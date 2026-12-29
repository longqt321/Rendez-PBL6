import type { Prisma } from "../../generated/prisma/client"

export async function replacePlaceTags(
  tx: Prisma.TransactionClient,
  placeId: string,
  rawTags: readonly string[],
): Promise<string[]> {
  const tags = [...new Set(rawTags.map((tag) => tag.trim()).filter(Boolean))]
  await tx.placeTag.deleteMany({ where: { placeId } })
  const rows = await Promise.all(
    tags.map(async (name, position) => {
      const tag = await tx.tag.upsert({
        where: { name },
        create: { name },
        update: {},
        select: { id: true },
      })
      return { tagId: tag.id, position }
    }),
  )
  if (rows.length > 0) {
    await tx.placeTag.createMany({
      data: rows.map((row) => ({
        placeId,
        tagId: row.tagId,
        position: row.position,
      })),
    })
  }
  return tags
}
