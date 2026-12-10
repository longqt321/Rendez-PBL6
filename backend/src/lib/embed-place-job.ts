import { createHash } from "node:crypto"
import { Prisma } from "../../generated/prisma/client"
import { CATEGORY_LABEL, parseApiCategory } from "./enums"
import { embedPassages, vectorToLiteral } from "./embeddings"
import { logger } from "./logger"
import { prisma } from "./prisma"

const MODEL_ID = "Xenova/bge-m3"
const DIM = 1024

/**
 * Tính & cập nhật vector `halfvec(1024)` vào `place_embeddings` cho 1 địa điểm.
 * Dùng cho job `embed-place` (event-driven khi Admin tạo/sửa/duyệt quán).
 */
export async function embedSinglePlace(placeId: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<
    {
      id: string
      name: string
      category: string
      district: string | null
      description: string | null
      tags: string[] | null
    }[]
  >(Prisma.sql`
    SELECT p.id, p.name, p.category::text AS category, p.district, p.description,
           COALESCE(
             (SELECT ARRAY_AGG(t.name ORDER BY pt.position, t.name)
              FROM place_tags pt
              JOIN tags t ON t.id = pt.tag_id
              WHERE pt.place_id = p.id),
             ARRAY[]::text[]
           ) AS tags
    FROM places p
    WHERE p.id = ${placeId}
      AND p.published_at IS NOT NULL
      AND p.deleted_at IS NULL
      AND p.status <> 'closed'
    LIMIT 1
  `)

  const place = rows[0]
  if (!place) return false

  const apiCat = parseApiCategory(place.category)
  const categoryLabel = apiCat ? CATEGORY_LABEL[apiCat] : ""
  const description = place.description?.trim().replace(/\s+/gu, " ") ?? ""
  const text = [
    place.name.trim(),
    categoryLabel && categoryLabel !== place.category ? categoryLabel : "",
    place.category,
    place.district ?? "",
    (place.tags ?? []).join(" "),
    description,
  ]
    .filter((part) => part.length > 0)
    .join(" ")

  const hash = createHash("sha256").update(text).digest("hex")
  const [vec] = await embedPassages([text])
  if (!vec) {
    logger.warn({ placeId }, "embedSinglePlace: không encode được vector")
    return false
  }

  await prisma.$executeRaw`
    INSERT INTO place_embeddings (place_id, model, dim, embedding, content_hash)
    VALUES (${place.id}, ${MODEL_ID}, ${DIM}, ${vectorToLiteral(vec)}::halfvec, ${hash})
    ON CONFLICT (place_id) DO UPDATE SET
      model = EXCLUDED.model,
      dim = EXCLUDED.dim,
      embedding = EXCLUDED.embedding,
      content_hash = EXCLUDED.content_hash,
      embedded_at = NOW()
  `
  return true
}
