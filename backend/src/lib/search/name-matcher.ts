import { Prisma } from "../../../generated/prisma/client"
import { prisma } from "../prisma"
import { likeCondition } from "./lexical"

export const NAME_HAYSTACK = Prisma.sql`immutable_search_normalize(p.name)`

export async function nameCandidates(
  normalizedQuery: string,
  attrConditions: Prisma.Sql[],
  poolLimit: number,
): Promise<{ exact: string[]; prefix: string[]; tokens: string[]; fuzzy: string[] }> {
  const queryTokens = normalizedQuery.split(/\s+/).filter((t) => t.length > 0)
  const tokenConditions = queryTokens.map((t) => likeCondition(NAME_HAYSTACK, t, "contains"))

  const [exactRows, prefixRows, tokenRows] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT p.id
      FROM places p
      WHERE ${Prisma.join(attrConditions, " AND ")}
        AND ${NAME_HAYSTACK} = immutable_search_normalize(${normalizedQuery})
      LIMIT ${poolLimit}
    `),
    prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT p.id
      FROM places p
      WHERE ${Prisma.join(attrConditions, " AND ")}
        AND ${likeCondition(NAME_HAYSTACK, normalizedQuery, "prefix")}
        AND ${NAME_HAYSTACK} <> immutable_search_normalize(${normalizedQuery})
      ORDER BY length(${NAME_HAYSTACK}) ASC
      LIMIT ${poolLimit}
    `),
    queryTokens.length > 1
      ? prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
          SELECT p.id
          FROM places p
          WHERE ${Prisma.join(attrConditions, " AND ")}
            AND ${Prisma.join(tokenConditions, " AND ")}
          ORDER BY abs(length(${NAME_HAYSTACK}) - length(immutable_search_normalize(${normalizedQuery}))) ASC
          LIMIT ${poolLimit}
        `)
      : Promise.resolve([]),
  ])

  const exact = exactRows.map((r) => r.id)
  const prefix = prefixRows.map((r) => r.id)
  const tokens = tokenRows.map((r) => r.id)

  // Trigram fuzzy fallback (pure pg_trgm, <5ms) when exact/prefix/all-tokens miss due to typos
  let fuzzy: string[] = []
  if (
    exact.length === 0 &&
    prefix.length === 0 &&
    tokens.length === 0 &&
    normalizedQuery.length >= 4
  ) {
    const fuzzyRows = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT p.id
      FROM places p
      WHERE ${Prisma.join(attrConditions, " AND ")}
        AND word_similarity(immutable_search_normalize(${normalizedQuery}), ${NAME_HAYSTACK}) >= 0.35
      ORDER BY word_similarity(immutable_search_normalize(${normalizedQuery}), ${NAME_HAYSTACK}) DESC,
               length(${NAME_HAYSTACK}) ASC
      LIMIT ${poolLimit}
    `)
    fuzzy = fuzzyRows.map((r) => r.id)
  }

  return { exact, prefix, tokens, fuzzy }
}
