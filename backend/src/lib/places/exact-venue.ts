import { Prisma } from "../../../generated/prisma/client"
import { prisma } from "../prisma"
import { NAME_HAYSTACK } from "../search/name-matcher"
import { normalizeSearchText } from "../search-synonyms"

export async function hasExactVenueName(q: string, baseConditions: Prisma.Sql[]): Promise<boolean> {
  const normalized = normalizeSearchText(q)
  if (!normalized) return false
  const rows = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT p.id
    FROM places p
    WHERE ${Prisma.join(baseConditions, " AND ")}
      AND ${NAME_HAYSTACK} = immutable_search_normalize(${normalized})
    LIMIT 1
  `)
  return rows.length > 0
}
