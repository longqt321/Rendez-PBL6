import { embedQuery, vectorToLiteral } from "../embeddings"
import { prisma } from "../prisma"
import { logger } from "../logger"
import { Prisma } from "../../../generated/prisma/client"

export interface DenseCandidate {
  id: string
  distance: number
}

const MAX_COSINE_DISTANCE = 0.62

export async function denseCandidates(
  query: string,
  limit: number,
  attrConditions?: Prisma.Sql[],
): Promise<DenseCandidate[] | null> {
  const vec = await embedQuery(query)
  if (!vec) return null
  const vecLiteral = vectorToLiteral(vec)
  const conditions =
    attrConditions && attrConditions.length > 0
      ? attrConditions
      : [
          Prisma.sql`p.published_at IS NOT NULL`,
          Prisma.sql`p.status <> 'closed'`,
          Prisma.sql`p.deleted_at IS NULL`,
        ]
  const oversampleLimit = Math.max(limit * 4, 150)
  try {
    const rows = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL hnsw.iterative_scan = relaxed_order")
      return tx.$queryRaw<{ place_id: string; distance: number }[]>(Prisma.sql`
        WITH coarse AS (
          SELECT pe.place_id, pe.embedding
          FROM place_embeddings pe
          JOIN places p ON p.id = pe.place_id
          WHERE ${Prisma.join(conditions, " AND ")}
          ORDER BY (binary_quantize(pe.embedding)::bit(1024)) <~> (binary_quantize(${vecLiteral}::halfvec)::bit(1024)) ASC
          LIMIT ${oversampleLimit}
        )
        SELECT c.place_id, (c.embedding <=> ${vecLiteral}::halfvec)::float8 AS distance
        FROM coarse c
        WHERE (c.embedding <=> ${vecLiteral}::halfvec) <= ${MAX_COSINE_DISTANCE}
        ORDER BY distance ASC
        LIMIT ${limit}
      `)
    })
    return rows.map((row) => ({ id: row.place_id, distance: Number(row.distance) }))
  } catch (err) {
    logger.warn({ err }, "dense search thất bại, fallback lexical")
    return null
  }
}
