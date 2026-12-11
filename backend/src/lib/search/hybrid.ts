import { Prisma } from "../../../generated/prisma/client"
import { prisma } from "../prisma"
import { normalizeSearchText, synonymVariants } from "../search-synonyms"
import { detectIntentAttributes, extractMatchedPhrases } from "../intent-lexicon"
import { promotePlaceFilters } from "../places/query-promotion"
import { selectPlaces } from "../places/select"
import { toPlaceDto, type PlaceDto, type PlaceRow, type PlaceFilters } from "../places/types"
import { denseCandidates } from "./dense"
import { nameCandidates } from "./name-matcher"
import { structuredCandidates } from "./intent"
import { buildFtsTsQuery, fieldBoostedLexicalRank, ftsRankSql, QUERY_STOPWORDS } from "./lexical"
import { rerankDocuments } from "./reranker"
import { fuseRrfScored, calculateEgrfK } from "./rrf"
import { CATEGORY_LABEL, parseApiCategory } from "../enums"
import { scoreGatedLtr } from "../models/self-trained"
import type { PlaceExplain } from "@rendez/schema"

export const HYBRID_POOL = 50
export const HYBRID_MAX_RESULTS = 100

let cachedCorpusSize: { value: number; expiresAt: number } | null = null
const CORPUS_SIZE_TTL_MS = 5 * 60 * 1_000

async function getCorpusSize(): Promise<number> {
  const now = Date.now()
  if (cachedCorpusSize && now < cachedCorpusSize.expiresAt) {
    return cachedCorpusSize.value
  }
  const rows = await prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
    SELECT COUNT(*)::int AS count
    FROM places p
    WHERE p.published_at IS NOT NULL AND p.status <> 'closed' AND p.deleted_at IS NULL
  `)
  const value = Number(rows[0]?.count ?? 0)
  cachedCorpusSize = { value, expiresAt: now + CORPUS_SIZE_TTL_MS }
  return value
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

function buildRichPlaceDoc(row: PlaceRow): string {
  const apiCat = parseApiCategory(row.category)
  const catLabel = apiCat ? CATEGORY_LABEL[apiCat] : row.category
  const parts = [
    row.name.trim(),
    catLabel,
    row.district ?? "",
    row.address,
    (row.tags ?? []).join(", "),
    row.description ? row.description.trim().slice(0, 220) : "",
  ].filter((part) => part.length > 0)
  return parts.join(" | ")
}

function computeContextualBoost(row: PlaceRow, filters: PlaceFilters): number {
  let boost = 0

  // 1. Soft tags preference boost (replaces hard AND filter on NL tags)
  if (filters.softTags && filters.softTags.length > 0 && row.tags.length > 0) {
    const placeTagsNorm = row.tags.map((t) => normalizeSearchText(t))
    let matched = 0
    for (const wanted of filters.softTags) {
      const wNorm = normalizeSearchText(wanted)
      if (wNorm && placeTagsNorm.some((pt) => pt.includes(wNorm) || wNorm.includes(pt))) {
        matched += 1
      }
    }
    if (matched > 0) {
      boost += Math.min(0.18, matched * 0.09)
    }
  }

  // 2. Soft price preference (NULL-safe: never eliminates the 83.3% NULL-price places)
  if (filters.softPriceMax !== undefined && row.price_level !== null) {
    boost += row.price_level <= filters.softPriceMax ? 0.1 : -0.06
  }
  if (filters.softPriceMin !== undefined && row.price_level !== null) {
    boost += row.price_level >= filters.softPriceMin ? 0.14 : -0.06
  }

  // 3. Geo-decay proximity boost when user coordinates are available
  if (
    filters.lat !== undefined &&
    filters.lng !== undefined &&
    row.lat !== null &&
    row.lng !== null
  ) {
    const distKm = haversineKm(filters.lat, filters.lng, row.lat, row.lng)
    const decay = Math.exp(-distKm / 4.0)
    const weight = filters.sort === "distance" ? 0.35 : 0.14
    boost += weight * decay
  }

  // 4. Subtle image + Wilson Score lower bound quality tie-breaker
  if (row.image_url) boost += 0.02
  boost += wilsonLowerBound(Number(row.positive_ratio), Number(row.review_count)) * 0.08

  return boost
}

/**
 * Wilson Score Lower Bound (z = 1.645, 90% confidence) cho tỷ lệ đánh giá tích cực.
 * Thay thế heuristic cảm tính: quán ít đánh giá tự co về mức an toàn, quán nhiều đánh giá tốt xếp cao hơn.
 */
function wilsonLowerBound(positiveRatioPct: number, reviewCount: number): number {
  if (reviewCount <= 0) return 0
  const p = Math.max(0, Math.min(1, positiveRatioPct / 100))
  const z = 1.645
  const z2 = z * z
  const denom = 1 + z2 / reviewCount
  const center = p + z2 / (2 * reviewCount)
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * reviewCount)) / reviewCount)
  return Math.max(0, (center - margin) / denom)
}

/**
 * Chấm điểm thống kê theo trường (Field-Weighted Lexical + Phrase Bonus) — 0ms CPU, thay thế Cross-Encoder nặng.
 */
function computeStatisticalFieldScore(row: PlaceRow, normalizedQuery: string): number {
  if (!normalizedQuery) return 0
  const tokens = normalizedQuery
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !QUERY_STOPWORDS.has(t))
  if (tokens.length === 0) return 0

  const nameNorm = normalizeSearchText(row.name)
  const tagsNorm = normalizeSearchText((row.tags ?? []).join(" "))
  let score = 0

  if (nameNorm.includes(normalizedQuery)) {
    score += 0.25
  }
  let nameHits = 0
  let tagHits = 0
  for (const tok of tokens) {
    if (nameNorm.includes(tok)) nameHits += 1
    if (tagsNorm.includes(tok)) tagHits += 1
  }
  score += Math.min(0.42, (nameHits / tokens.length) * 0.42)
  score += Math.min(0.2, (tagHits / tokens.length) * 0.2)
  return score
}

function findResidualEntityTokens(normalizedQuery: string, matchedPhrases: string[]): string[] {
  if (!normalizedQuery) return []
  const chars = [...normalizedQuery]
  const masked = new Array<boolean>(chars.length).fill(false)

  for (const rawPhrase of matchedPhrases) {
    const phrase = normalizeSearchText(rawPhrase)
    if (!phrase) continue
    let from = 0
    for (;;) {
      const idx = normalizedQuery.indexOf(phrase, from)
      if (idx === -1) break
      const before = idx === 0 ? " " : (normalizedQuery[idx - 1] ?? " ")
      const after = normalizedQuery[idx + phrase.length] ?? " "
      if (before === " " && after === " ") {
        for (let i = idx; i < idx + phrase.length; i += 1) masked[i] = true
      }
      from = idx + 1
    }
  }

  const remaining = chars.map((ch, idx) => (masked[idx] ? " " : ch)).join("")
  return remaining.split(/\s+/).filter((token) => token.length >= 2 && !QUERY_STOPWORDS.has(token))
}

async function runHybridPass(params: {
  effectiveFilters: PlaceFilters & { q: string }
  fullQuery: string
  attrFilters: PlaceFilters
  buildConditionsFn: (f: PlaceFilters) => Prisma.Sql[]
  precomputedNames?: { exact: string[]; prefix: string[]; tokens: string[]; fuzzy: string[] }
  poolLimit: number
  corpusSize: number
}): Promise<{ items: PlaceDto[]; total: number }> {
  const {
    effectiveFilters,
    fullQuery,
    attrFilters,
    buildConditionsFn,
    precomputedNames,
    poolLimit,
    corpusSize,
  } = params

  const attrConditions = buildConditionsFn({ ...attrFilters, q: undefined })
  const lexicalConditions = buildConditionsFn({ ...attrFilters, q: effectiveFilters.q })
  const rankVariants = [
    effectiveFilters.q,
    ...synonymVariants(normalizeSearchText(effectiveFilters.q)),
  ]
  const lexicalRank = fieldBoostedLexicalRank(rankVariants)
  const ftsTsQuery = buildFtsTsQuery(effectiveFilters.q)

  const intent = detectIntentAttributes(fullQuery)
  const matchedPhrases = extractMatchedPhrases(fullQuery)
  const normalizedQuery = normalizeSearchText(effectiveFilters.q)
  const residualEntityTokens = findResidualEntityTokens(
    normalizeSearchText(fullQuery),
    matchedPhrases,
  )
  const isPureIntentQuery = matchedPhrases.length > 0 && residualEntityTokens.length === 0

  const [dense, lexicalRows, ftsRows, names, structuredRows] = await Promise.all([
    // Always embed FULL query (preserving category/dish context) rather than stripped residualText!
    denseCandidates(fullQuery, poolLimit, attrConditions),
    prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT p.id
      FROM places p
      WHERE ${Prisma.join(lexicalConditions, " AND ")}
      ORDER BY ${lexicalRank} DESC, p.created_at DESC, p.id DESC
      LIMIT ${poolLimit}
    `),
    ftsTsQuery
      ? prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
          SELECT p.id
          FROM places p
          WHERE ${Prisma.join(attrConditions, " AND ")}
            AND p.search_tsv @@ to_tsquery('simple', ${ftsTsQuery})
          ORDER BY ${ftsRankSql(ftsTsQuery)} DESC, p.created_at DESC, p.id DESC
          LIMIT ${poolLimit}
        `)
      : Promise.resolve([]),
    precomputedNames ?? nameCandidates(normalizedQuery, attrConditions, poolLimit),
    structuredCandidates(intent, attrConditions, poolLimit),
  ])

  // Evidence Extraction + Gating Controller (hiệu chỉnh S-5):
  // - Chỉ triệt tiêu nhánh semantic/structured khi khớp CHÍNH XÁC tên quán (`hasExact`).
  // - Khi chỉ khớp prefix hoặc 1-2 token tên quán (VD: "cà phê muối"), giữ nhánh ngữ nghĩa
  //   & thuộc tính với trọng số cân bằng để không làm mất các quán có món trong tags/mô tả.
  const hasExact = names.exact.length > 0
  const hasPrefix = names.prefix.length > 0
  const hasTokens = names.tokens.length > 0
  const hasFuzzy = names.fuzzy.length > 0

  const lexicalWeight = 1.0
  let exactWeight = 0
  let prefixWeight = 0
  let tokenWeight = 0
  let fuzzyWeight = 0
  let denseWeight: number
  let structuredWeight: number

  if (hasExact && !isPureIntentQuery) {
    exactWeight = 6.0
    prefixWeight = hasPrefix ? 3.0 : 0
    tokenWeight = hasTokens ? 2.0 : 0
    structuredWeight = 0.0
    denseWeight = 0.0
  } else if (!isPureIntentQuery && (hasPrefix || hasTokens)) {
    prefixWeight = hasPrefix ? 2.8 : 0
    tokenWeight = hasTokens ? 1.6 : 0
    structuredWeight = 1.0
    denseWeight = 2.4
  } else if (!isPureIntentQuery && hasFuzzy) {
    fuzzyWeight = 3.2
    structuredWeight = 0.8
    denseWeight = 2.6
  } else {
    const hasCategoryAttr =
      intent.categories.length > 0 ||
      intent.tags.length > 0 ||
      intent.districts.length > 0 ||
      intent.alwaysOpen
    if (hasCategoryAttr) {
      structuredWeight = 1.8
      denseWeight = 2.4
      exactWeight = hasExact ? 2.0 : 0
      prefixWeight = hasPrefix ? 0.75 : 0
      tokenWeight = hasTokens ? 0.75 : 0
    } else {
      structuredWeight = 0.8
      denseWeight = 2.8
    }
  }

  const hasAnyLexicalOrStructured =
    lexicalRows.length > 0 ||
    ftsRows.length > 0 ||
    hasExact ||
    hasPrefix ||
    hasTokens ||
    hasFuzzy ||
    structuredRows.length > 0
  // Khi không có tín hiệu từ khóa/cấu trúc nào, vẫn giữ ứng viên dense gần (distance <= 0.45)
  // thay vì xóa trắng hoàn toàn cho câu 1 từ sau promotion (vd: "cafe muối" -> residual "muối").
  const filteredDense = dense
    ? hasAnyLexicalOrStructured
      ? dense
      : dense.filter((candidate) => candidate.distance <= 0.45)
    : null

  const egrfK = calculateEgrfK(corpusSize)
  const scored = fuseRrfScored(
    [
      { ids: lexicalRows.map((row) => row.id), weight: lexicalWeight },
      ...(ftsRows.length > 0 ? [{ ids: ftsRows.map((row) => row.id), weight: 1.4 }] : []),
      ...(filteredDense
        ? [{ ids: filteredDense.map((candidate) => candidate.id), weight: denseWeight }]
        : []),
      { ids: names.exact, weight: exactWeight },
      { ids: names.prefix, weight: prefixWeight },
      { ids: names.tokens, weight: tokenWeight },
      ...(hasFuzzy ? [{ ids: names.fuzzy, weight: fuzzyWeight }] : []),
      { ids: structuredRows, weight: structuredWeight },
    ],
    egrfK,
  )
  if (scored.length === 0) return { items: [], total: 0 }

  const scoreById = new Map(scored.map((entry) => [entry.id, entry.score]))
  const maxRrf = scored[0]?.score || 1
  const rankedIds = scored.map((entry) => entry.id)

  const rows = await prisma.$queryRaw<PlaceRow[]>(Prisma.sql`
    ${selectPlaces()}
    WHERE p.id IN (${Prisma.join(rankedIds.map((id) => Prisma.sql`${id}`))})
      AND ${Prisma.join(attrConditions, " AND ")}
  `)

  // Pre-sort by Stage 2 RRF before sending Top-K to Stage 3 Cross-Encoder Reranker
  rows.sort((a, b) => (scoreById.get(b.id) ?? 0) - (scoreById.get(a.id) ?? 0))

  // Stage 3: Neural Cross-Encoder Reranking (skip when exact venue name matched)
  const rerankScores =
    hasExact && !isPureIntentQuery
      ? null
      : await rerankDocuments(
          fullQuery,
          rows.map((row) => ({ id: row.id, text: buildRichPlaceDoc(row) })),
        )

  // Stage 4: Intent-Conditioned Gated LTR (tự train) + Contextual Business Ranking
  const finalScoreById = new Map<string, number>()
  const explainById = new Map<string, PlaceExplain>()
  const normalizedFull = normalizeSearchText(fullQuery)
  const qTokens = normalizedFull
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !QUERY_STOPWORDS.has(t))
  const denseMap = new Map(
    (filteredDense ?? []).map((c, idx) => [c.id, { sim: Math.max(0, 1 - c.distance), rank: idx }]),
  )
  const exactSet = new Set(names.exact)
  const prefixSet = new Set(names.prefix)
  const fuzzySet = new Set(names.fuzzy)
  const queryMeta = [
    hasExact || hasPrefix ? 1 : 0,
    hasFuzzy ? 1 : 0,
    intent.categories.length > 0 || intent.districts.length > 0 || intent.tags.length > 0 ? 1 : 0,
    Math.min(1, qTokens.length / 6),
  ]

  for (const row of rows) {
    const normRrf = (scoreById.get(row.id) ?? 0) / maxRrf
    const ceScore = rerankScores?.get(row.id)
    const fieldScore = computeStatisticalFieldScore(row, normalizedFull)

    const dInfo = denseMap.get(row.id)
    const nameNorm = normalizeSearchText(row.name)
    const tagsNorm = normalizeSearchText((row.tags ?? []).join(" "))
    const nameHits = qTokens.filter((t) => nameNorm.includes(t)).length
    const tagHits = qTokens.filter((t) => tagsNorm.includes(t)).length
    const catMatch =
      intent.categories.length === 0 || intent.categories.includes(row.category as never) ? 1 : 0
    const distMatch =
      intent.districts.length === 0 || (row.district && intent.districts.includes(row.district))
        ? 1
        : 0
    const feats = [
      dInfo ? dInfo.sim : 0,
      dInfo ? 1 / (1 + dInfo.rank / 10) : 0,
      exactSet.has(row.id) ? 1 : 0,
      prefixSet.has(row.id) ? 1 : 0,
      qTokens.length > 0 ? nameHits / qTokens.length : 0,
      fuzzySet.has(row.id) ? 1 : 0,
      qTokens.length > 0 ? tagHits / qTokens.length : 0,
      (catMatch + distMatch) / 2,
      wilsonLowerBound(Number(row.positive_ratio), Number(row.review_count)),
      row.image_url ? 1 : 0,
    ]
    const ltr = scoreGatedLtr(queryMeta, feats)
    if (ltr) explainById.set(row.id, ltr.explain)

    const relevance =
      ceScore !== undefined
        ? 0.65 * ceScore + 0.35 * normRrf
        : ltr
          ? 0.55 * normRrf + 0.3 * ltr.score + 0.15 * fieldScore
          : 0.72 * normRrf + 0.28 * fieldScore
    const contextBoost = computeContextualBoost(row, attrFilters)
    finalScoreById.set(row.id, relevance + contextBoost)
  }

  rows.sort((a, b) => {
    const scoreA = finalScoreById.get(a.id) ?? 0
    const scoreB = finalScoreById.get(b.id) ?? 0
    if (Math.abs(scoreB - scoreA) > 1e-5) return scoreB - scoreA
    return a.id.localeCompare(b.id)
  })

  return {
    items: rows.map((row) => ({ ...toPlaceDto(row), explain: explainById.get(row.id) })),
    total: rows.length,
  }
}

export async function hybridSearch(
  filters: PlaceFilters & { q: string },
  buildConditionsFn: (f: PlaceFilters) => Prisma.Sql[],
  poolLimit: number = HYBRID_POOL,
): Promise<{ items: PlaceDto[]; total: number; relaxedFilters?: boolean } | null> {
  const baseAttrConditions = buildConditionsFn({ ...filters, q: undefined })
  const normalizedFullQuery = normalizeSearchText(filters.q)
  const promotion = promotePlaceFilters(filters)

  const [guardNames, corpusSize] = await Promise.all([
    nameCandidates(normalizedFullQuery, baseAttrConditions, poolLimit),
    getCorpusSize(),
  ])

  // Entity Guard (S-1): nếu không khớp chính xác tên riêng 1 quán, promote bộ lọc cứng từ query
  // và truyền phần text dư `residualQuery` vào lexical/FTS, nhưng luôn giữ fullQuery cho dense & reranker.
  const canPromote = guardNames.exact.length === 0 && promotion.hasPromotedConstraints

  if (canPromote) {
    const residualText = promotion.promotedFilters.q ?? filters.q
    const promotedResult = await runHybridPass({
      effectiveFilters: { ...promotion.promotedFilters, q: residualText },
      fullQuery: filters.q,
      attrFilters: promotion.promotedFilters,
      buildConditionsFn,
      poolLimit,
      corpusSize,
    })

    if (promotedResult.items.length > 0) {
      return promotedResult
    }

    // Auto-Relaxation: nếu lọc cứng trả về 0, nới lỏng về điều kiện gốc và gắn cờ `relaxedFilters: true`.
    const fallbackResult = await runHybridPass({
      effectiveFilters: filters,
      fullQuery: filters.q,
      attrFilters: filters,
      buildConditionsFn,
      precomputedNames: guardNames,
      poolLimit,
      corpusSize,
    })
    return fallbackResult.items.length > 0
      ? { ...fallbackResult, relaxedFilters: true }
      : fallbackResult
  }

  return runHybridPass({
    effectiveFilters: filters,
    fullQuery: filters.q,
    attrFilters: filters,
    buildConditionsFn,
    precomputedNames: guardNames,
    poolLimit,
    corpusSize,
  })
}
