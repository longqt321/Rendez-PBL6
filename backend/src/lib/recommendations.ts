import { subDays } from "date-fns"
import { Prisma } from "../../generated/prisma/client"
import { db } from "./kysely"
import { prisma } from "./prisma"
import { vectorToLiteral } from "./embeddings"
import { selectPlacesQuery } from "./places/select"
import { toPlaceDto, type PlaceRow } from "./places"
import { buildRecExplain, scoreHeteroLightGcn } from "./models/self-trained"
import {
  buildPrStemExplain,
  buildTasteUserVector,
  loadPrStemRuntime,
  scorePlacesWithRuntime,
  userVectorHasSignal,
  userVectorSeedCount,
} from "./pr-stem-runtime"
import {
  THOMPSON_EXPLORATION_MAX_DAYS,
  createSeededRng,
  getUserTaste,
  isTasteEmpty,
  isThompsonExplorationActive,
  onboardingDecayFactor,
  onboardingPlaceBoost,
  sampleCategoryThompson,
  thompsonCategoryAlpha,
  thompsonCategoryBeta,
  type CategoryBehaviorStats,
} from "./taste-profile"
import {
  applyCategoryCap,
  applyContextualScore,
  parsePgVector,
  rerankWithMmr,
  selectWithCap,
} from "./recommendations-ranking"

export { applyCategoryCap }

export const COLD_START_CAP_PER_CATEGORY = 3

export const HISTORY_WINDOW_DAYS = 90

export const AFFINITY_HALF_LIFE_DAYS = 30

const CANDIDATE_MULTIPLIER = 3

export interface RecommendationActor {
  userId: string | null
  anonId: string | null
  lat?: number
  lng?: number
}

const ROCCHIO_NEG_BETA = 0.5

export interface RecommendedPlaces {
  items: ReturnType<typeof toPlaceDto>[]

  strategy: "affinity" | "cold-start"

  seedCount: number
}

interface SeedRow {
  place_id: string
  weight: number
}

interface RelatedJson {
  id: string
  score: number
}

interface CacheRow {
  place_id: string
  related: RelatedJson[]
}

function baseConditions(): Prisma.Sql[] {
  return [
    Prisma.sql`p.published_at IS NOT NULL`,
    Prisma.sql`p.deleted_at IS NULL`,
    Prisma.sql`p.status <> 'closed'`,
  ]
}

export interface ScoredPlace {
  id: string
  score: number
}

export interface AffinityScoreSet {
  ranked: ScoredPlace[]

  hardExcluded: Set<string>

  impressionCounts: Map<string, number>
  seen: Set<string>
  seedCount: number
}

export interface ColdStartScore {
  id: string
  category: string
  score: number
  categoryRank: number
}

export async function scoreAffinity(actor: RecommendationActor): Promise<AffinityScoreSet | null> {
  const since = subDays(new Date(), HISTORY_WINDOW_DAYS)
  const actorCondition = actor.userId
    ? Prisma.sql`user_id = ${actor.userId}::uuid`
    : Prisma.sql`anon_id = ${actor.anonId}`

  const seeds = await prisma.$queryRaw<SeedRow[]>(Prisma.sql`
    SELECT place_id,
           (
             MAX(
               CASE
                 WHEN weight > 0 THEN weight * EXP(-LN(2) * GREATEST(0, EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400.0) / ${AFFINITY_HALF_LIFE_DAYS})
                 ELSE 0.0
               END
             ) + LN(
               1.0 + GREATEST(
                 0.0,
                 SUM(weight * EXP(-LN(2) * GREATEST(0, EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400.0) / ${AFFINITY_HALF_LIFE_DAYS}))
               )
             )
           )::float8 AS weight
    FROM interaction_events
    WHERE created_at >= ${since}
      AND place_id IS NOT NULL
      AND weight != 0
      AND event_type <> 'place_impression'
      AND ${actorCondition}
    GROUP BY place_id
    HAVING SUM(
      weight * EXP(-LN(2) * GREATEST(0, EXTRACT(EPOCH FROM (NOW() - created_at)) / 86400.0) / ${AFFINITY_HALF_LIFE_DAYS})
    ) > 0
    ORDER BY weight DESC, place_id ASC
    LIMIT 50
  `)
  if (seeds.length === 0) return null

  const totalWeight = seeds.reduce((sum, seed) => sum + seed.weight, 0)
  if (totalWeight <= 0) return null

  const seedIds = seeds.map((seed) => seed.place_id)
  const seenQuery = db
    .selectFrom("interaction_events")
    .select("place_id")
    .distinct()
    .where("created_at", ">=", since)
    .where("place_id", "is not", null)
    .where("weight", "!=", 0)
    .where("event_type", "!=", "place_impression")

  const [cacheRows, seenRows, negSeeds] = await Promise.all([
    db
      .selectFrom("affinity_cache")
      .select(["place_id", "related"])
      .where("place_id", "in", seedIds)
      .execute() as Promise<CacheRow[]>,

    (actor.userId
      ? seenQuery.where("user_id", "=", actor.userId)
      : seenQuery.where("anon_id", "=", actor.anonId!)
    ).execute(),
    prisma.$queryRaw<SeedRow[]>(Prisma.sql`
      SELECT place_id, ABS(SUM(weight))::float8 AS weight
      FROM interaction_events
      WHERE created_at >= ${since}
        AND place_id IS NOT NULL
        AND weight < 0
        AND ${actorCondition}
      GROUP BY place_id
      LIMIT 20
    `),
  ])
  const cacheByPlace = new Map(cacheRows.map((entry) => [entry.place_id, entry.related]))
  const seen = new Set(
    seenRows.map((row) => row.place_id).filter((id): id is string => id !== null),
  )

  const hardExcluded = new Set(negSeeds.map((n) => n.place_id))
  const impressionCounts = new Map<string, number>()
  for (const id of seen) {
    impressionCounts.set(id, (impressionCounts.get(id) ?? 0) + 1)
  }

  const cfScores = new Map<string, number>()
  for (const seed of seeds) {
    const share = seed.weight / totalWeight
    const related = cacheByPlace.get(seed.place_id) ?? []
    for (const item of related) {
      if (item.score <= 0 || hardExcluded.has(item.id)) continue
      cfScores.set(item.id, (cfScores.get(item.id) ?? 0) + share * item.score)
    }
  }

  const contentScores = new Map<string, number>()
  const embLookupIds = [...new Set([...seedIds.slice(0, 24), ...negSeeds.map((n) => n.place_id)])]
  if (embLookupIds.length > 0) {
    const seedEmbRows = await prisma.$queryRaw<{ place_id: string; vec_text: string }[]>(
      Prisma.sql`
        SELECT place_id, embedding::text AS vec_text
        FROM place_embeddings
        WHERE place_id IN (${Prisma.join(embLookupIds)})
      `,
    )
    const embByPlace = new Map<string, Float32Array>()
    for (const row of seedEmbRows) {
      const vec = parsePgVector(row.vec_text)
      if (vec) embByPlace.set(row.place_id, vec)
    }

    const clusters: { vec: Float32Array; weight: number }[] = []
    const topSeeds = seeds.slice(0, 24)
    for (let idx = 0; idx < topSeeds.length; idx += 1) {
      const seed = topSeeds[idx]!
      const vec = embByPlace.get(seed.place_id)
      if (!vec) continue
      const sessionBoost = idx < 5 ? 1.35 : 1.0
      const w = (seed.weight / totalWeight) * sessionBoost

      let bestCluster = -1
      let bestSim = -1
      for (let c = 0; c < clusters.length; c += 1) {
        const cVec = clusters[c]!.vec
        let dot = 0
        let normSq = 0
        for (let d = 0; d < cVec.length; d += 1) {
          dot += cVec[d]! * vec[d]!
          normSq += cVec[d]! * cVec[d]!
        }
        const sim = normSq > 1e-12 ? dot / Math.sqrt(normSq) : 0
        if (sim > bestSim) {
          bestSim = sim
          bestCluster = c
        }
      }
      if (bestCluster >= 0 && (bestSim >= 0.72 || clusters.length >= 3)) {
        const target = clusters[bestCluster]!
        for (let d = 0; d < target.vec.length; d += 1) target.vec[d] = target.vec[d]! + w * vec[d]!
        target.weight += w
      } else {
        const copy = new Float32Array(vec.length)
        for (let d = 0; d < vec.length; d += 1) copy[d] = w * vec[d]!
        clusters.push({ vec: copy, weight: w })
      }
    }

    if (clusters.length > 0 && negSeeds.length > 0) {
      const negTotal = negSeeds.reduce((sum, s) => sum + s.weight, 0) || 1
      for (const neg of negSeeds) {
        const vec = embByPlace.get(neg.place_id)
        if (!vec) continue
        const w = (ROCCHIO_NEG_BETA * neg.weight) / negTotal
        for (const cl of clusters) {
          for (let d = 0; d < cl.vec.length; d += 1) cl.vec[d] = cl.vec[d]! - w * vec[d]!
        }
      }
    }

    const totalClusterWeight = clusters.reduce((s, c) => s + c.weight, 0) || 1
    const excludedList = [...hardExcluded]
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL hnsw.iterative_scan = relaxed_order")
      for (const cl of clusters) {
        let normSq = 0
        for (let d = 0; d < cl.vec.length; d += 1) normSq += cl.vec[d]! * cl.vec[d]!
        const norm = Math.sqrt(normSq)
        if (norm <= 1e-12) continue
        for (let d = 0; d < cl.vec.length; d += 1) cl.vec[d] = cl.vec[d]! / norm
        const centroidLit = vectorToLiteral(cl.vec)
        const clusterShare = 0.65 + 0.35 * (cl.weight / totalClusterWeight)

        const hnswRows = await tx.$queryRaw<{ id: string; sim: number }[]>(Prisma.sql`
          SELECT p.id, GREATEST(0.0, 1.0 - (pe.embedding <=> ${centroidLit}::halfvec))::float8 AS sim
          FROM place_embeddings pe
          JOIN places p ON p.id = pe.place_id
          WHERE ${Prisma.join(baseConditions(), " AND ")}
            ${excludedList.length > 0 ? Prisma.sql`AND p.id NOT IN (${Prisma.join(excludedList)})` : Prisma.empty}
          ORDER BY pe.embedding <=> ${centroidLit}::halfvec ASC
          LIMIT 35
        `)
        for (const row of hnswRows) {
          if (row.sim > 0 && !hardExcluded.has(row.id)) {
            const weightedSim = Number(row.sim) * clusterShare
            const prev = contentScores.get(row.id) ?? 0
            if (weightedSim > prev) contentScores.set(row.id, weightedSim)
          }
        }
      }
    })
  }

  if (contentScores.size === 0 && seedIds.length > 0) {
    const topSeedIds = seedIds.slice(0, 5)
    const attrFallbackRows = await prisma.$queryRaw<{ id: string; content_score: number }[]>(
      Prisma.sql`
        WITH seed_places AS (
          SELECT p.id, p.category, p.district,
                 COALESCE(
                   (SELECT ARRAY_AGG(pt.tag_id) FROM place_tags pt WHERE pt.place_id = p.id),
                   ARRAY[]::uuid[]
                 ) AS tag_ids
          FROM places p
          WHERE p.id IN (${Prisma.join(topSeedIds)})
        )
        SELECT
          p.id,
          MAX(
            0.55 * (CASE WHEN p.category = sp.category THEN 1.0 ELSE 0.0 END) +
            0.30 * (CASE WHEN p.district IS NOT NULL AND p.district = sp.district THEN 1.0 ELSE 0.0 END) +
            0.15 * (CASE WHEN EXISTS (
              SELECT 1 FROM place_tags pt WHERE pt.place_id = p.id AND pt.tag_id = ANY(sp.tag_ids)
            ) THEN 1.0 ELSE 0.0 END)
          )::float8 AS content_score
        FROM places p
        CROSS JOIN seed_places sp
        WHERE ${Prisma.join(baseConditions(), " AND ")}
          ${seen.size > 0 ? Prisma.sql`AND p.id NOT IN (${Prisma.join([...seen])})` : Prisma.empty}
        GROUP BY p.id
        ORDER BY content_score DESC, p.created_at DESC, p.id ASC
        LIMIT 40
      `,
    )
    for (const row of attrFallbackRows) {
      if (row.content_score > 0 && !seen.has(row.id)) {
        contentScores.set(row.id, Number(row.content_score))
      }
    }
  }

  const maxCf = Math.max(0, ...cfScores.values()) || 1
  const maxContent = Math.max(0, ...contentScores.values()) || 1
  const cfWeight = cfScores.size > 0 ? Math.min(0.7, 0.55 + (seeds.length / 10) * 0.15) : 0
  const contentWeight = contentScores.size > 0 ? 1 - cfWeight : 0

  const scores = new Map<string, number>()
  const allCandidateIds = new Set([...cfScores.keys(), ...contentScores.keys()])
  for (const id of allCandidateIds) {
    const cfNorm = (cfScores.get(id) ?? 0) / maxCf
    const ctNorm = (contentScores.get(id) ?? 0) / maxContent
    const blended = cfWeight * cfNorm + contentWeight * ctNorm
    if (blended > 0) scores.set(id, blended)
  }

  const ranked = [...scores.entries()]
    .filter(([placeId]) => !hardExcluded.has(placeId))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id, score]) => ({ id, score }))

  if (ranked.length === 0) return null
  return { ranked, hardExcluded, impressionCounts, seen, seedCount: seeds.length }
}

export async function scoreColdStart(): Promise<ColdStartScore[]> {
  const currentHourBucket = Math.floor(Date.now() / 3_600_000)

  const rows = await prisma.$queryRaw<
    { id: string; cat: string; des_score: number; cat_rank: number }[]
  >(Prisma.sql`
    WITH candidate_metrics AS (
      SELECT
        p.id,
        p.category::text AS cat,
        p.created_at,
        COALESCE(r.review_count, 0) AS v_i,
        COALESCE(r.rating, 0.0) AS r_bar,
        (
          0.35 * CASE WHEN EXISTS (SELECT 1 FROM place_images pi WHERE pi.place_id = p.id) THEN 1.0 ELSE 0.0 END +
          0.20 * CASE WHEN p.description IS NOT NULL AND length(p.description) > 10 THEN 1.0 ELSE 0.0 END +
          0.20 * CASE WHEN p.opening_hours IS NOT NULL THEN 1.0 ELSE 0.0 END +
          0.15 * CASE WHEN EXISTS (SELECT 1 FROM place_tags pt WHERE pt.place_id = p.id) THEN 1.0 ELSE 0.0 END +
          0.10 * CASE WHEN p.phone IS NOT NULL THEN 1.0 ELSE 0.0 END
        ) AS c_i
      FROM places p
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS review_count,
               COALESCE(AVG(CASE rv.tier WHEN 'must_try' THEN 5.0 WHEN 'good' THEN 4.0 WHEN 'ok' THEN 3.0 ELSE 0.0 END)::float8, 0.0) AS rating
        FROM reviews rv
        WHERE rv.place_id = p.id AND rv.deleted_at IS NULL
      ) r ON true
      WHERE ${Prisma.join(baseConditions(), " AND ")}
    ),
    scored AS (
      SELECT
        m.id,
        m.cat,
        (
          -- Bayesian Rating chuẩn hoá về [0, 1] (w_r = 0.50), prior cố định 3.8 tránh double-count c_i
          0.50 * (((m.v_i * m.r_bar + 10.0 * 3.8) / (m.v_i + 10.0)) / 5.0) +
          -- Metadata Completeness Score (w_c = 0.30)
          0.30 * m.c_i +
          -- Recency Score (w_t = 0.15)
          0.15 * GREATEST(0.0, 1.0 - (EXTRACT(EPOCH FROM (NOW() - m.created_at)) / 86400.0) / 365.0) +
          -- Deterministic Jitter Hash (beta = 0.05)
          0.05 * (('x' || substr(md5(m.id || ${currentHourBucket.toString()}), 1, 8))::bit(32)::bigint / 4294967296.0)
        ) AS des_score
      FROM candidate_metrics m
    ),
    ranked_by_cat AS (
      SELECT
        s.id,
        s.cat,
        s.des_score,
        ROW_NUMBER() OVER (PARTITION BY s.cat ORDER BY s.des_score DESC)::int AS cat_rank
      FROM scored s
    )
    SELECT rbc.id, rbc.cat, rbc.des_score, rbc.cat_rank
    FROM ranked_by_cat rbc
  `)
  return rows.map((row) => ({
    id: row.id,
    category: row.cat,
    score: Number(row.des_score),
    categoryRank: row.cat_rank,
  }))
}

async function coldStartCandidates(
  limit: number,
  capPerCategory: number = COLD_START_CAP_PER_CATEGORY,
  excludeIds?: Set<string>,
): Promise<string[]> {
  const scored = await scoreColdStart()
  return scored
    .filter((row) => row.categoryRank <= capPerCategory && (!excludeIds || !excludeIds.has(row.id)))
    .sort(
      (a, b) => a.categoryRank - b.categoryRank || b.score - a.score || a.id.localeCompare(b.id),
    )
    .slice(0, limit * CANDIDATE_MULTIPLIER)
    .map((row) => row.id)
}

async function fetchRows(ids: string[]): Promise<PlaceRow[]> {
  if (ids.length === 0) return []
  const rows = (await selectPlacesQuery()
    .where("p.id", "in", ids)
    .where("p.published_at", "is not", null)
    .where("p.status", "!=", "closed")
    .where("p.deleted_at", "is", null)
    .execute()) as PlaceRow[]
  const byId = new Map(rows.map((row) => [row.id, row]))
  return ids.map((id) => byId.get(id)).filter((row): row is PlaceRow => row !== undefined)
}

async function loadColdStartSeedTokens(userId: string): Promise<string[]> {
  const [savedRows, reviewRows] = await Promise.all([
    prisma.$queryRaw<{ place_id: string }[]>(Prisma.sql`
      SELECT place_id, MAX(created_at) AS last_at
      FROM interaction_events
      WHERE user_id = ${userId}::uuid
        AND event_type = 'place_save'
        AND place_id IS NOT NULL
      GROUP BY place_id
      ORDER BY last_at DESC
      LIMIT 20
    `),
    prisma.review.findMany({
      where: {
        authorId: userId,
        deletedAt: null,
        tier: { in: ["good", "must_try"] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { placeId: true },
    }),
  ])
  const ids: string[] = []
  const seen = new Set<string>()
  for (const id of [
    ...savedRows.map((row) => row.place_id),
    ...reviewRows.map((row) => row.placeId),
  ]) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

interface UserRecommendationBehavior {
  totalEvents: number
  byCategory: Map<string, CategoryBehaviorStats>
}

async function loadUserRecommendationBehavior(
  userId: string,
  since: Date,
): Promise<UserRecommendationBehavior> {
  const [totalRows, categoryRows] = await Promise.all([
    prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
      SELECT COUNT(*)::int AS count
      FROM interaction_events
      WHERE user_id = ${userId}::uuid
    `),
    prisma.$queryRaw<{ category: string; positive: number; negative: number }[]>(Prisma.sql`
      SELECT p.category::text AS category,
             COUNT(*) FILTER (WHERE e.weight > 0)::int AS positive,
             COUNT(*) FILTER (WHERE e.weight <= 0)::int AS negative
      FROM interaction_events e
      JOIN places p ON p.id = e.place_id
      WHERE e.user_id = ${userId}::uuid
        AND e.place_id IS NOT NULL
        AND e.created_at >= ${since}
      GROUP BY p.category::text
    `),
  ])
  const byCategory = new Map<string, CategoryBehaviorStats>()
  for (const row of categoryRows) {
    byCategory.set(row.category, {
      positive: Number(row.positive),
      negative: Number(row.negative),
    })
  }
  return { totalEvents: Number(totalRows[0]?.count ?? 0), byCategory }
}

function thompsonCategoryAdjustment(
  taste: Parameters<typeof sampleCategoryThompson>[0],
  category: string,
  stats: CategoryBehaviorStats | undefined,
  rng: () => number,
): number {
  const sample = sampleCategoryThompson(taste, category, stats, rng)
  const alpha = thompsonCategoryAlpha(taste, category, stats)
  const beta = thompsonCategoryBeta(stats)
  const mean = alpha / (alpha + beta)
  return 0.1 * (sample - mean)
}

async function getPrStemColdStart(
  userId: string,
  limit: number,
): Promise<RecommendedPlaces | null> {
  const runtime = loadPrStemRuntime()
  if (!runtime) return null
  try {
    const now = new Date()
    const behaviorSince = subDays(now, THOMPSON_EXPLORATION_MAX_DAYS)
    const [taste, seedPlaceIds, behavior] = await Promise.all([
      getUserTaste(userId),
      loadColdStartSeedTokens(userId),
      loadUserRecommendationBehavior(userId, behaviorSince),
    ])
    const seedTokens: number[][] = []
    for (const id of seedPlaceIds) {
      const place = runtime.placeById.get(id)
      if (place && place.tokens.length > 0) seedTokens.push([...place.tokens])
    }
    const vector = buildTasteUserVector(taste, seedTokens, undefined, runtime.model.D)
    if (!userVectorHasSignal(vector)) return null

    const scored = scorePlacesWithRuntime(runtime, vector)
    const rows = (await selectPlacesQuery()
      .where("p.published_at", "is not", null)
      .where("p.deleted_at", "is", null)
      .where("p.status", "!=", "closed")
      .execute()) as PlaceRow[]
    const rowById = new Map(rows.map((row) => [row.id, row]))
    const districtSet = new Set(taste.districts)
    const hasOnboarding = !isTasteEmpty(taste)
    const onboardingDecay = onboardingDecayFactor(taste, now)
    const exploreThompson =
      hasOnboarding && isThompsonExplorationActive(taste, behavior.totalEvents, now)
    const rng = createSeededRng(`${userId}:${Math.floor(now.getTime() / 3_600_000)}`)
    const ranked: { row: PlaceRow; score: number; result: (typeof scored)[number] }[] = []
    for (const result of scored) {
      const row = rowById.get(result.id)
      if (!row) continue
      let score = result.score
      if (row.district && districtSet.has(row.district)) score += 0.15
      if (hasOnboarding) {
        score += onboardingPlaceBoost(taste, row, now) * onboardingDecay
        if (exploreThompson) {
          score +=
            thompsonCategoryAdjustment(
              taste,
              row.category,
              behavior.byCategory.get(row.category),
              rng,
            ) * onboardingDecay
        }
      }
      ranked.push({ row, score, result })
    }
    ranked.sort((a, b) => b.score - a.score || a.row.id.localeCompare(b.row.id))

    const picked: typeof ranked = []
    const pickedIds = new Set<string>()
    const categoryCounts = new Map<string, number>()
    for (const candidate of ranked) {
      if (picked.length >= limit) break
      const count = categoryCounts.get(candidate.row.category) ?? 0
      if (count >= COLD_START_CAP_PER_CATEGORY) continue
      picked.push(candidate)
      pickedIds.add(candidate.row.id)
      categoryCounts.set(candidate.row.category, count + 1)
    }
    if (picked.length < limit) {
      for (const candidate of ranked) {
        if (picked.length >= limit) break
        if (pickedIds.has(candidate.row.id)) continue
        picked.push(candidate)
        pickedIds.add(candidate.row.id)
      }
    }

    return {
      items: picked.map((candidate) => ({
        ...toPlaceDto(candidate.row),
        explain: buildPrStemExplain(candidate.result, runtime, vector),
      })),
      strategy: "cold-start",
      seedCount: userVectorSeedCount(vector),
    }
  } catch {
    return null
  }
}

export async function getRecommendedPlaces(
  actor: RecommendationActor,
  limit: number,
): Promise<RecommendedPlaces> {
  const affinity = actor.userId || actor.anonId ? await scoreAffinity(actor) : null

  let onboardingPrefs: {
    vibes?: string[]
    priceLevel?: string | null
    district?: string | null
  } | null = null
  if (!affinity && (actor.userId || actor.anonId)) {
    const actorCond = actor.userId
      ? Prisma.sql`user_id = ${actor.userId}::uuid`
      : Prisma.sql`anon_id = ${actor.anonId}`
    const obRows = await prisma.$queryRaw<{ context: Record<string, unknown> }[]>(Prisma.sql`
      SELECT context
      FROM interaction_events
      WHERE event_type = 'onboarding_step_complete'
        AND ${actorCond}
      ORDER BY created_at DESC
      LIMIT 1
    `)
    if (obRows[0]?.context) {
      onboardingPrefs = obRows[0].context
    }
  }

  if (affinity) {
    const candidateIds = affinity.ranked
      .slice(0, limit * CANDIDATE_MULTIPLIER)
      .map((item) => item.id)
    const affinityRows = await fetchRows(candidateIds)
    const rawScoreMap = new Map(affinity.ranked.map((item) => [item.id, item.score]))
    const contextScores = applyContextualScore(
      affinityRows,
      rawScoreMap,
      actor,
      affinity.impressionCounts,
    )
    const actorKey = actor.userId ?? (actor.anonId ? `anon:${actor.anonId}` : "")
    const graphScoreMap = new Map<string, number>()
    if (actorKey) {
      for (const row of affinityRows) {
        const gScore = scoreHeteroLightGcn(actorKey, row.id)
        if (gScore !== null) {
          graphScoreMap.set(row.id, gScore)
          contextScores.set(row.id, (contextScores.get(row.id) ?? 0) + 0.22 * gScore)
        }
      }
    }
    affinityRows.sort((a, b) => (contextScores.get(b.id) ?? 0) - (contextScores.get(a.id) ?? 0))

    const exploreSlots = limit >= 6 ? 1 : 0
    const mainLimit = limit - exploreSlots
    const picked = await rerankWithMmr(
      affinityRows,
      contextScores,
      mainLimit,
      COLD_START_CAP_PER_CATEGORY,
    )
    const hasAffinityMatch = picked.length > 0

    const categoryCounts = new Map<string, number>()
    for (const row of picked) {
      categoryCounts.set(row.category, (categoryCounts.get(row.category) ?? 0) + 1)
    }

    let coldOverflow: PlaceRow[] = []
    if (picked.length < limit) {
      const exclude = new Set<string>(affinity.hardExcluded)
      for (const row of picked) exclude.add(row.id)
      const backfillIds = await coldStartCandidates(
        limit - picked.length,
        COLD_START_CAP_PER_CATEGORY,
        exclude,
      )
      const backfillRows = await fetchRows(backfillIds)
      const extra = selectWithCap(
        backfillRows,
        limit - picked.length,
        COLD_START_CAP_PER_CATEGORY,
        categoryCounts,
      )
      picked.push(...extra.picked)
      coldOverflow = extra.overflow
    }

    if (picked.length < limit) {
      const seenPicked = new Set(picked.map((row) => row.id))
      for (const row of [...affinityRows, ...coldOverflow]) {
        if (picked.length >= limit) break
        if (!seenPicked.has(row.id)) {
          picked.push(row)
          seenPicked.add(row.id)
        }
      }
    }

    if (picked.length > 0) {
      const strategy = hasAffinityMatch ? "affinity" : "cold-start"
      return {
        items: picked.map((row) => ({
          ...toPlaceDto(row),
          explain: buildRecExplain({
            strategy,
            graphScore: graphScoreMap.get(row.id) ?? rawScoreMap.get(row.id) ?? null,
            contextScore: Math.max(0.15, Math.min(1, contextScores.get(row.id) ?? 0.3)),
            trustScore: row.review_count > 0 ? Number(row.positive_ratio) / 100 : 0.25,
          }),
        })),
        strategy,
        seedCount: hasAffinityMatch ? affinity.seedCount : 0,
      }
    }
  }

  if (!affinity && actor.userId) {
    const prStemResult = await getPrStemColdStart(actor.userId, limit)
    if (prStemResult) return prStemResult
  }

  const now = new Date()
  const fallbackTaste = !affinity && actor.userId ? await getUserTaste(actor.userId) : null
  const fallbackHasTaste = fallbackTaste !== null && !isTasteEmpty(fallbackTaste)
  const fallbackBehavior =
    fallbackHasTaste && actor.userId
      ? await loadUserRecommendationBehavior(
          actor.userId,
          subDays(now, THOMPSON_EXPLORATION_MAX_DAYS),
        )
      : null
  const fallbackDecay = fallbackTaste ? onboardingDecayFactor(fallbackTaste, now) : 1
  const fallbackExplore =
    fallbackTaste !== null &&
    fallbackHasTaste &&
    fallbackBehavior !== null &&
    isThompsonExplorationActive(fallbackTaste, fallbackBehavior.totalEvents, now)
  const fallbackRng =
    actor.userId !== null
      ? createSeededRng(`${actor.userId}:${Math.floor(now.getTime() / 3_600_000)}`)
      : createSeededRng(`${actor.anonId}:${Math.floor(now.getTime() / 3_600_000)}`)

  const ids = await coldStartCandidates(limit * 3)
  const rows = await fetchRows(ids)
  if (onboardingPrefs || fallbackHasTaste) {
    const vibes = new Set([...(onboardingPrefs?.vibes ?? []), ...(fallbackTaste?.vibes ?? [])])
    const prefPrice = onboardingPrefs?.priceLevel
      ? Number(onboardingPrefs.priceLevel)
      : (fallbackTaste?.priceLevel ?? null)
    const prefDistrict = onboardingPrefs?.district ?? null
    const prefDistricts = new Set(fallbackTaste?.districts ?? [])
    const score = (r: PlaceRow) => {
      let value =
        (vibes.has(r.category) ? 2 : 0) +
        (prefDistrict && r.district === prefDistrict ? 1.5 : 0) +
        (prefPrice && r.price_level === prefPrice ? 1 : 0)
      if (r.district && prefDistricts.has(r.district)) value += 0.15
      if (fallbackTaste && fallbackHasTaste) {
        value += onboardingPlaceBoost(fallbackTaste, r, now) * fallbackDecay
        if (fallbackExplore && fallbackBehavior) {
          value +=
            thompsonCategoryAdjustment(
              fallbackTaste,
              r.category,
              fallbackBehavior.byCategory.get(r.category),
              fallbackRng,
            ) * fallbackDecay
        }
      }
      return value
    }
    rows.sort((a, b) => score(b) - score(a))
    if (onboardingPrefs) {
      return {
        items: rows.slice(0, limit).map(toPlaceDto),
        strategy: "affinity",
        seedCount: vibes.size,
      }
    }
  }
  return {
    items: rows.slice(0, limit).map((row) => ({
      ...toPlaceDto(row),
      explain: buildRecExplain({
        strategy: "cold-start",
        graphScore: null,
        contextScore: row.district ? 0.35 : 0.2,
        trustScore: row.review_count > 0 ? Number(row.positive_ratio) / 100 : 0.25,
      }),
    })),
    strategy: "cold-start",
    seedCount: 0,
  }
}
