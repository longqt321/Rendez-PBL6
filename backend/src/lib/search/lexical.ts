import { Prisma } from "../../../generated/prisma/client"
import { normalizeSearchText, synonymVariants } from "../search-synonyms"
import { NAME_HAYSTACK } from "./name-matcher"

// Materialized column backed by GIN index `places_search_text_trgm_idx` (migration 20261208163000)
// Includes name, address, city, district, tags, and description.
export const HAYSTACK = Prisma.sql`p.search_text`
export const COMPACT_HAYSTACK = Prisma.sql`replace(p.search_text, ' ', '')`

export const QUERY_STOPWORDS = new Set([
  "a",
  "the",
  "in",
  "at",
  "near",
  "me",
  "my",
  "with",
  "for",
  "of",
  "to",
  "and",
  "or",
  "is",
  "are",
  "be",
  "on",
  "by",
  "from",
  "where",
  "what",
  "get",
  "some",
  "something",
  "good",
  "best",
  "great",
  "nice",
  "top",
  "cheap",
  "place",
  "places",
  "spot",
  "spots",
  "tonight",
  "dinner",
  "lunch",
  "o",
  "co",
  "tai",
  "gan",
  "nao",
  "gi",
  "khong",
  "va",
  "voi",
  "de",
  "thi",
  "mot",
  "nhung",
  "cac",
  "toi",
  "minh",
  "rat",
  "cung",
  "hay",
  "ngon",
  "quan",
  "tot",
])

export function escapeLikeSql(keyword: string): Prisma.Sql {
  return Prisma.sql`replace(replace(replace(immutable_search_normalize(${keyword}), '!', '!!'), '%', '!%'), '_', '!_')`
}

export function likeCondition(
  haystack: Prisma.Sql,
  keyword: string,
  mode: "contains" | "prefix" = "contains",
): Prisma.Sql {
  if (!normalizeSearchText(keyword)) return Prisma.sql`FALSE`
  const escaped = escapeLikeSql(keyword)
  const pattern =
    mode === "prefix" ? Prisma.sql`${escaped} || '%'` : Prisma.sql`'%' || ${escaped} || '%'`
  return Prisma.sql`${haystack} LIKE ${pattern} ESCAPE '!'`
}

export function keywordCondition(keyword: string): Prisma.Sql {
  const variants = [keyword, ...synonymVariants(normalizeSearchText(keyword))]
  const unique = [...new Set(variants)]
  return Prisma.sql`(${Prisma.join(
    unique.map((variant) => likeCondition(HAYSTACK, variant)),
    " OR ",
  )})`
}

export function searchTokenCondition(token: string): Prisma.Sql {
  const variants = [token, ...synonymVariants(normalizeSearchText(token))]
  const unique = [...new Set(variants)]
  return Prisma.sql`(${Prisma.join(
    unique.map(
      (variant) =>
        Prisma.sql`(${likeCondition(HAYSTACK, variant)} OR ${likeCondition(COMPACT_HAYSTACK, variant)})`,
    ),
    " OR ",
  )})`
}

export function searchCondition(query: string): Prisma.Sql {
  const normalized = normalizeSearchText(query)
  const allTokens = normalized.split(" ").filter((token) => token.length > 0)
  if (allTokens.length === 0) return Prisma.sql`FALSE`
  const meaningful = allTokens.filter((token) => !QUERY_STOPWORDS.has(token))
  const tokens = meaningful.length > 0 ? meaningful : allTokens
  const tokenConds = tokens.map(searchTokenCondition)
  const base = Prisma.sql`(${Prisma.join(tokenConds, " AND ")})`

  const phraseVariants = synonymVariants(normalized)
  if (phraseVariants.length === 0) return base

  const alternatives = phraseVariants.map((variant) => {
    const variantTokens = variant
      .split(" ")
      .filter((token) => token.length > 0 && !QUERY_STOPWORDS.has(token))
    if (variantTokens.length === 0) return null
    return Prisma.sql`(${Prisma.join(variantTokens.map(searchTokenCondition), " AND ")})`
  })
  const validAlternatives = alternatives.filter((item): item is Prisma.Sql => item !== null)
  if (validAlternatives.length === 0) return base
  return Prisma.sql`(${base} OR ${Prisma.join(validAlternatives, " OR ")})`
}

export function fieldBoostedLexicalRank(variants: string[]): Prisma.Sql {
  const nameScores = variants.map(
    (v) => Prisma.sql`similarity(${NAME_HAYSTACK}, immutable_search_normalize(${v})) * 3`,
  )
  const haystackScores = variants.map(
    (v) => Prisma.sql`similarity(${HAYSTACK}, immutable_search_normalize(${v}))`,
  )
  return Prisma.sql`GREATEST(${Prisma.join([...nameScores, ...haystackScores], ", ")})`
}

/**
 * Xây chuỗi tsquery ('simple') cho cột `p.search_tsv` (weights A: name, B: tags, C: district/addr, D: desc).
 * Dùng OR giữa các token có nghĩa để tăng recall và để `ts_rank_cd` ưu tiên dòng khớp đủ nhiều token.
 */
export function buildFtsTsQuery(query: string): string | null {
  const normalized = normalizeSearchText(query)
  const allTokens = normalized.split(" ").filter((t) => t.length > 0)
  if (allTokens.length === 0) return null
  const meaningful = allTokens.filter((t) => !QUERY_STOPWORDS.has(t))
  const tokens = meaningful.length > 0 ? meaningful : allTokens
  const expanded = new Set<string>()
  for (const tok of tokens) {
    expanded.add(tok)
    for (const v of synonymVariants(tok)) {
      for (const vt of v.split(" ").filter((x) => x.length > 1 && !QUERY_STOPWORDS.has(x))) {
        expanded.add(vt)
      }
    }
  }
  const safe = [...expanded].map((t) => t.replace(/[^a-z0-9]/g, "")).filter((t) => t.length > 0)
  if (safe.length === 0) return null
  return safe.map((t) => `${t}:*`).join(" | ")
}

export function ftsRankSql(tsQuery: string): Prisma.Sql {
  return Prisma.sql`ts_rank_cd('{0.1, 0.25, 0.5, 1.0}', p.search_tsv, to_tsquery('simple', ${tsQuery}))`
}
