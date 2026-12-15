import type { Hono } from "hono"
import {
  addPlaceImagesInputSchema,
  placeMediaKindSchema,
  validateProfileImageUrl,
  type PlaceMediaItem,
  type ProfileMediaFolder,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import { env } from "../env"
import { isLocalMediaFallbackEnabled, localMediaBaseUrl } from "../lib/media-storage"
import { db, sql } from "../lib/kysely"
import { prisma } from "../lib/prisma"
import { idempotency } from "../lib/idempotency"
import { SLUG_ID_RE } from "../lib/cursor"
import { ApiError } from "../lib/errors"
import { requireAuth } from "../lib/session"

export function registerPlaceMediaRoutes(
  router: Hono<AppEnv>,
  invalidatePlacesReadCaches: () => void,
): void {
  router.get("/places/:id/media", async (c) => {
    const id = c.req.param("id")
    if (!SLUG_ID_RE.test(id)) throw new ApiError(404, "Không tìm thấy địa điểm")
    const found = await prisma.place.findFirst({
      where: { id, publishedAt: { not: null }, deletedAt: null },
      select: { id: true },
    })
    if (!found) throw new ApiError(404, "Không tìm thấy địa điểm")

    const rawKind = c.req.query("kind")
    const parsedKind = rawKind ? placeMediaKindSchema.safeParse(rawKind) : null
    if (parsedKind && !parsedKind.success) {
      throw new ApiError(400, "Loại ảnh không hợp lệ")
    }
    const placeMediaQuery = db
      .selectFrom("place_images as pi")
      .leftJoin("users as u", "u.id", "pi.uploaded_by_id")
      .where("pi.place_id", "=", id)
      .select([
        sql<string>`pi.id::text`.as("id"),
        "pi.url",
        sql<"venue" | "dish_real" | "menu_price">`pi.kind::text`.as("kind"),
        "pi.captured_at",
        sql<"place" | "post">`'place'::text`.as("source_type"),
        "u.name as author_name",
        sql<string | null>`NULL::text`.as("post_id"),
      ])

    const postMediaQuery = db
      .selectFrom("post_images as psi")
      .innerJoin("posts as p", "p.id", "psi.post_id")
      .innerJoin("users as u", "u.id", "p.author_id")
      .where("p.place_id", "=", id)
      .where("p.deleted_at", "is", null)
      .select([
        sql<string>`psi.id::text`.as("id"),
        "psi.url",
        sql<"venue" | "dish_real" | "menu_price">`psi.kind::text`.as("kind"),
        "psi.captured_at",
        sql<"place" | "post">`'post'::text`.as("source_type"),
        "u.name as author_name",
        sql<string | null>`p.id::text`.as("post_id"),
      ])

    let combined = db
      .selectFrom(placeMediaQuery.unionAll(postMediaQuery).as("combined"))
      .selectAll()
    if (parsedKind?.success) {
      combined = combined.where("combined.kind", "=", parsedKind.data)
    }

    const rows = await combined.orderBy("combined.captured_at", "desc").limit(60).execute()

    const items: PlaceMediaItem[] = rows.map((r) => ({
      id: r.id,
      url: r.url,
      kind: r.kind,
      capturedAt: r.captured_at.toISOString(),
      sourceType: r.source_type,
      ...(r.author_name ? { authorName: r.author_name } : {}),
      ...(r.post_id ? { postId: r.post_id } : {}),
    }))
    return c.json({ items, next: null })
  })

  router.post("/places/:id/images", requireAuth, idempotency(), async (c) => {
    const id = c.req.param("id")
    if (!SLUG_ID_RE.test(id)) throw new ApiError(404, "Không tìm thấy địa điểm")
    const found = await prisma.place.findFirst({
      where: { id, publishedAt: { not: null }, deletedAt: null },
      select: { id: true },
    })
    if (!found) throw new ApiError(404, "Không tìm thấy địa điểm")

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = addPlaceImagesInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu ảnh không hợp lệ")
    }

    const userId = c.get("userId")
    const localFallback = isLocalMediaFallbackEnabled()
    const hasR2Public = env.r2Configured && env.R2_PUBLIC_BASE_URL.length > 0
    if (!hasR2Public && !localFallback) {
      throw new ApiError(400, "Tính năng ảnh chưa được cấu hình")
    }
    const fallbackBaseUrl = localFallback ? localMediaBaseUrl() : undefined
    const publicBaseUrl = hasR2Public ? env.R2_PUBLIC_BASE_URL : (fallbackBaseUrl ?? "")
    const folder: ProfileMediaFolder = "places"
    for (const img of parsed.data.images) {
      const check = validateProfileImageUrl(img.url, {
        userId,
        folder,
        publicBaseUrl,
        fallbackBaseUrl,
      })
      if (!check.ok) throw new ApiError(400, check.message)
    }

    const created = await prisma.$transaction(
      parsed.data.images.map((img, idx) =>
        prisma.placeImage.create({
          data: {
            placeId: id,
            url: img.url,
            kind: img.kind,
            uploadedById: userId,
            position: 100 + idx,
          },
          select: { id: true, url: true, kind: true, capturedAt: true },
        }),
      ),
    )
    invalidatePlacesReadCaches()

    return c.json(
      {
        items: created.map((item) => ({
          id: item.id,
          url: item.url,
          kind: item.kind,
          capturedAt: item.capturedAt.toISOString(),
          sourceType: "place" as const,
        })),
      },
      201,
    )
  })
}
