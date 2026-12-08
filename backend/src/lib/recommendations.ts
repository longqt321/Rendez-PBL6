import { subDays } from "date-fns"
import { isOpenNow } from "@rendez/schema"
import { Prisma } from "../../generated/prisma/client"
import { db } from "./kysely"
import { prisma } from "./prisma"
import { vectorToLiteral } from "./embeddings"
import { selectPlacesQuery } from "./places/select"
import { toPlaceDto, type PlaceRow } from "./places"

/** Số place tối đa mỗi ngành hàng trong danh sách cold-start. */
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
const MMR_LAMBDA = 0.75

function parsePgVector(raw: string): Float32Array | null {
  if (!raw || raw.length < 3) return null
  const inner = raw.startsWith("[") && raw.endsWith("]") ? raw.slice(1, -1) : raw
  const parts = inner.split(",")
  const arr = new Float32Array(parts.length)
  for (let i = 0; i < parts.length; i += 1) {
    const val = Number(parts[i])
    if (!Number.isFinite(val)) return null
    arr[i] = val
  }
  return arr
}

function cosineSim(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length)
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < len; i += 1) {
    const x = a[i]!
    const y = b[i]!
    dot += x * y
    na += x * x
    nb += y * y
  }
  const denom = Math.sqrt(na * nb)
  return denom > 1e-12 ? dot / denom : 0
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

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

/** Một place kèm điểm gợi ý đã chuẩn hoá. */
export interface ScoredPlace {
  id: string
  score: number
}

/** Kết quả chấm điểm nhánh affinity cho một actor. */
export interface AffinityScoreSet {
  /** Place ứng viên (đã loại place actor từng tương tác), xếp giảm dần theo score. */
  ranked: ScoredPlace[]
  /** Place actor đã tương tác trong cửa sổ lịch sử — không gợi ý lại. */
  seen: Set<string>
  seedCount: number
}

/** Một place kèm điểm DES (cold-start) và hạng trong nhóm ngành hàng. */
export interface ColdStartScore {
  id: string
  category: string
  score: number
  categoryRank: number
}

/**
 * Chấm điểm affinity cho một actor: lan truyền weight từ seed sang place liên
 * quan qua `affinity_cache`, chuẩn hoá theo tổng weight seed.
 * Trả null khi actor chưa có tương tác dương nào.
 */
export async function scoreAffinity(actor: RecommendationActor): Promise<AffinityScoreSet | null> {
  const since = subDays(new Date(), HISTORY_WINDOW_DAYS)
  const actorCondition = actor.userId
    ? Prisma.sql`user_id = ${actor.userId}::uuid`
    : Prisma.sql`anon_id = ${actor.anonId}`

  // R-2 (Net-Positive Aggregation) + R-3 (Log-Dampened Seed Weighting):
  // Bỏ lọc `weight > 0` ở WHERE và dồn sang `HAVING SUM(...) > 0` để hành động huỷ lưu / ẩn
  // (-3 / -5) triệt tiêu được seed dương trước đó. Nén logarit tránh F5 xem lặp 1 quán đè bẹp save/review.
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

  // Tổng weight seed để chuẩn hoá — seed nặng đóng góp nhiều hơn vào score.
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
    // Loại place actor đã tương tác thực sự (bỏ qua place_impression weight = 0).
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

  const cfScores = new Map<string, number>()
  for (const seed of seeds) {
    const share = seed.weight / totalWeight
    const related = cacheByPlace.get(seed.place_id) ?? []
    for (const item of related) {
      if (item.score <= 0 || seen.has(item.id)) continue
      cfScores.set(item.id, (cfScores.get(item.id) ?? 0) + share * item.score)
    }
  }

  // Rocchio User Profile Centroid + pgvector HNSW (luôn chạy & blend với EASE^R thay vì khóa sau <15):
  // Phủ 100% catalog (kể cả quán mới chưa có trong affinity_cache) và trừ negative feedback.
  const contentScores = new Map<string, number>()
  const embLookupIds = [...new Set([...seedIds.slice(0, 20), ...negSeeds.map((n) => n.place_id)])]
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

    let centroid: Float32Array | null = null
    for (const seed of seeds.slice(0, 20)) {
      const vec = embByPlace.get(seed.place_id)
      if (!vec) continue
      if (!centroid) centroid = new Float32Array(vec.length)
      const w = seed.weight / totalWeight
      for (let i = 0; i < centroid.length; i += 1) centroid[i] = centroid[i]! + w * vec[i]!
    }
    if (centroid && negSeeds.length > 0) {
      const negTotal = negSeeds.reduce((sum, s) => sum + s.weight, 0) || 1
      for (const neg of negSeeds) {
        const vec = embByPlace.get(neg.place_id)
        if (!vec) continue
        const w = (ROCCHIO_NEG_BETA * neg.weight) / negTotal
        for (let i = 0; i < centroid.length; i += 1) centroid[i] = centroid[i]! - w * vec[i]!
      }
    }
    if (centroid) {
      let normSq = 0
      for (let i = 0; i < centroid.length; i += 1) normSq += centroid[i]! * centroid[i]!
      const norm = Math.sqrt(normSq)
      if (norm > 1e-12) {
        for (let i = 0; i < centroid.length; i += 1) centroid[i] = centroid[i]! / norm
        const centroidLit = vectorToLiteral(centroid)
        const hnswRows = await prisma.$queryRaw<{ id: string; sim: number }[]>(Prisma.sql`
          SELECT p.id, GREATEST(0.0, 1.0 - (pe.embedding <=> ${centroidLit}::vector))::float8 AS sim
          FROM place_embeddings pe
          JOIN places p ON p.id = pe.place_id
          WHERE ${Prisma.join(baseConditions(), " AND ")}
            ${seen.size > 0 ? Prisma.sql`AND p.id NOT IN (${Prisma.join([...seen])})` : Prisma.empty}
          ORDER BY pe.embedding <=> ${centroidLit}::vector ASC
          LIMIT 60
        `)
        for (const row of hnswRows) {
          if (row.sim > 0 && !seen.has(row.id)) {
            contentScores.set(row.id, Number(row.sim))
          }
        }
      }
    }
  }

  // Fallback thuộc tính (category/district/tags) khi DB chưa có embedding (vd môi trường test/chưa backfill)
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

  // Adaptive Hybrid Blending: khi có tín hiệu CF trực tiếp, giữ sàn >= 0.425 và tăng dần tới 0.65 theo độ dày lịch sử.
  const maxCf = Math.max(0, ...cfScores.values()) || 1
  const maxContent = Math.max(0, ...contentScores.values()) || 1
  const cfWeight = cfScores.size > 0 ? Math.min(0.65, 0.4 + (seeds.length / 10) * 0.25) : 0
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
    .filter(([placeId]) => !seen.has(placeId))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id, score]) => ({ id, score }))

  if (ranked.length === 0) return null
  return { ranked, seen, seedCount: seeds.length }
}

/**
 * Áp giới hạn `cap` quán mỗi ngành hàng ở vòng 1 để đa dạng danh sách;
 * nếu vòng 1 vẫn thiếu `< limit` thì bổ sung từ overflow theo đúng thứ tự điểm.
 */
export function applyCategoryCap(
  rows: PlaceRow[],
  limit: number,
  cap: number = COLD_START_CAP_PER_CATEGORY,
): PlaceRow[] {
  const counts = new Map<string, number>()
  const { picked, overflow } = selectWithCap(rows, limit, cap, counts)
  for (const row of overflow) {
    if (picked.length >= limit) break
    picked.push(row)
  }
  return picked
}

function selectWithCap(
  rows: PlaceRow[],
  limit: number,
  cap: number,
  counts: Map<string, number>,
): { picked: PlaceRow[]; overflow: PlaceRow[] } {
  const picked: PlaceRow[] = []
  const overflow: PlaceRow[] = []
  for (const row of rows) {
    if (picked.length >= limit) break
    const count = counts.get(row.category) ?? 0
    if (count < cap) {
      picked.push(row)
      counts.set(row.category, count + 1)
    } else {
      overflow.push(row)
    }
  }
  return { picked, overflow }
}

/**
 * Nhánh cold-start theo thuật toán DES (Deterministic Exposure Scheduling):
 * 1. Bayesian Rating với prior cố định mu_0 = 3.8, m_0 = 10 (không double-count c_i).
 * 2. Điểm cơ sở chất lượng nội dung:
 *    S_cold(i) = 0.50 * (R_hat(i) / 5.0) + 0.30 * C(i) + 0.15 * T(i) + 0.05 * h(i, b)
 *    (bỏ trọng số verified chết 0.20 vì 0/552 quán có verified=true).
 * 3. Đa dạng hoá ngành hàng theo capPerCategory.
 */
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

/** Bọc `scoreColdStart` cho luồng gợi ý: áp category cap, xếp hạng và cắt limit. */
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

/** Lấy dòng đầy đủ cho danh sách id, giữ đúng thứ tự đã xếp. */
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

/** MMR Diversity Reranker trên `place_embeddings` kèm category cap. */
async function rerankWithMmr(
  candidates: PlaceRow[],
  baseScores: Map<string, number>,
  limit: number,
  capPerCategory: number,
): Promise<PlaceRow[]> {
  if (candidates.length <= 1) return candidates.slice(0, limit)
  const ids = candidates.map((r) => r.id)
  const embRows = await prisma.$queryRaw<{ place_id: string; vec_text: string }[]>(Prisma.sql`
    SELECT place_id, embedding::text AS vec_text
    FROM place_embeddings
    WHERE place_id IN (${Prisma.join(ids)})
  `)
  const embMap = new Map<string, Float32Array>()
  for (const row of embRows) {
    const v = parsePgVector(row.vec_text)
    if (v) embMap.set(row.place_id, v)
  }

  const remaining = [...candidates]
  const picked: PlaceRow[] = []
  const catCounts = new Map<string, number>()

  while (picked.length < limit && remaining.length > 0) {
    let bestIdx = -1
    let bestMmr = -Infinity
    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i]!
      if ((catCounts.get(cand.category) ?? 0) >= capPerCategory) continue
      const rel = baseScores.get(cand.id) ?? 0
      const cVec = embMap.get(cand.id)
      let maxSim = 0
      if (cVec && picked.length > 0) {
        for (const chosen of picked) {
          const pVec = embMap.get(chosen.id)
          if (pVec) {
            const sim = cosineSim(cVec, pVec)
            if (sim > maxSim) maxSim = sim
          }
        }
      }
      const mmr = MMR_LAMBDA * rel - (1 - MMR_LAMBDA) * maxSim
      if (mmr > bestMmr) {
        bestMmr = mmr
        bestIdx = i
      }
    }
    if (bestIdx === -1) break
    const chosen = remaining.splice(bestIdx, 1)[0]!
    picked.push(chosen)
    catCounts.set(chosen.category, (catCounts.get(chosen.category) ?? 0) + 1)
  }
  return picked
}

function applyContextualScore(
  rows: PlaceRow[],
  baseScoreMap: Map<string, number>,
  actor: RecommendationActor,
): Map<string, number> {
  const adjusted = new Map<string, number>()
  for (const row of rows) {
    let score = baseScoreMap.get(row.id) ?? 0
    if (
      actor.lat !== undefined &&
      actor.lng !== undefined &&
      row.lat !== null &&
      row.lng !== null
    ) {
      const distKm = haversineKm(actor.lat, actor.lng, row.lat, row.lng)
      score += 0.12 * Math.exp(-distKm / 4.0)
    }
    if (row.opening_hours && isOpenNow(row.opening_hours) === true) {
      score += 0.08
    }
    adjusted.set(row.id, score)
  }
  return adjusted
}

/**
 * Gợi ý cho một actor. Luôn trả ít nhất cold-start khi DB có place — caller
 * không phải xử lý "rỗng hoàn toàn" trừ khi catalog trống.
 */
export async function getRecommendedPlaces(
  actor: RecommendationActor,
  limit: number,
): Promise<RecommendedPlaces> {
  const affinity = actor.userId || actor.anonId ? await scoreAffinity(actor) : null

  if (affinity) {
    const candidateIds = affinity.ranked
      .slice(0, limit * CANDIDATE_MULTIPLIER)
      .map((item) => item.id)
    const affinityRows = await fetchRows(candidateIds)
    const rawScoreMap = new Map(affinity.ranked.map((item) => [item.id, item.score]))
    const contextScores = applyContextualScore(affinityRows, rawScoreMap, actor)
    affinityRows.sort((a, b) => (contextScores.get(b.id) ?? 0) - (contextScores.get(a.id) ?? 0))

    // Dành 1 slot exploration (khi limit >= 6) cho quán mới/ít tương tác từ DES cold-start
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
      const exclude = new Set<string>(affinity.seen)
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
      return {
        items: picked.map(toPlaceDto),
        strategy: hasAffinityMatch ? "affinity" : "cold-start",
        seedCount: hasAffinityMatch ? affinity.seedCount : 0,
      }
    }
  }

  const ids = await coldStartCandidates(limit)
  const rows = await fetchRows(ids)
  return { items: rows.slice(0, limit).map(toPlaceDto), strategy: "cold-start", seedCount: 0 }
}
