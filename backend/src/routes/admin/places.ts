import {
  createPlaceSubmissionInputSchema,
  stripSearchQuery,
  updateAdminPlaceInputSchema,
  type PlaceCategory,
} from "@rendez/schema"
import type { Hono } from "hono"
import type { PlaceCategory as PrismaPlaceCategory, Prisma } from "../../../generated/prisma/client"
import type { AppEnv } from "../../app"
import { recordAuditLog } from "../../lib/audit-log"
import { SLUG_ID_RE, encodeCursor } from "../../lib/cursor"
import { toPrismaCategory } from "../../lib/enums"
import { ApiError } from "../../lib/errors"
import { db, sql } from "../../lib/kysely"
import { prisma } from "../../lib/prisma"
import { requireRole } from "../../lib/session"
import { slugify } from "../../lib/slug"
import { enqueueEmbedPlace } from "../../lib/queue"
import { invalidateSuggestionCache } from "../../lib/suggestions"
import { invalidatePlacesReadCaches } from "../places"
import {
  ADMIN_CONSTANTS,
  PLACE_CATEGORY_FILTERS,
  PLACE_VISIBILITY_FILTERS,
  parseAdminCursor,
  reqIp,
  toAdminPlaceDto,
  type PlaceAdminRow,
} from "./shared"

async function replacePlaceTags(
  tx: Prisma.TransactionClient,
  placeId: string,
  rawTags: readonly string[],
): Promise<string[]> {
  const tags = [...new Set(rawTags.map((tag) => tag.trim()).filter(Boolean))]
  await tx.placeTag.deleteMany({ where: { placeId } })
  const rows: { tagId: string; position: number }[] = []
  for (const [position, name] of tags.entries()) {
    const tag = await tx.tag.upsert({
      where: { name },
      create: { name },
      update: {},
      select: { id: true },
    })
    rows.push({ tagId: tag.id, position })
  }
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

export function registerAdminPlaceRoutes(router: Hono<AppEnv>): void {
  router.get("/admin/places", requireRole("admin", "moderator"), async (c) => {
    const rawVisibility = c.req.query("visibility") ?? "all"
    const visibility = PLACE_VISIBILITY_FILTERS.has(rawVisibility) ? rawVisibility : "all"
    const district = c.req.query("district")?.trim()
    const rawCategory = c.req.query("category")?.trim()
    const category =
      rawCategory && PLACE_CATEGORY_FILTERS.has(rawCategory as PlaceCategory)
        ? (rawCategory as PlaceCategory)
        : null
    const rawQ = stripSearchQuery(c.req.query("q")) || undefined
    const cursor = parseAdminCursor(c.req.query("cursor"), SLUG_ID_RE)

    let query = db
      .selectFrom("places as p")
      .select([
        "p.id",
        "p.name",
        "p.address",
        "p.district",
        sql<string>`p.category::text`.as("category"),
        "p.price_level",
        sql<string>`p.status::text`.as("status"),
        "p.lat",
        "p.lng",
        "p.published_at",
        "p.moderation_status",
        "p.moderation_note",
        "p.moderated_at",
        "p.created_at",
        sql<number>`(SELECT COUNT(*)::int FROM reviews r WHERE r.place_id = p.id AND r.deleted_at IS NULL)`.as(
          "review_count",
        ),
        sql<number>`(SELECT COUNT(*)::int FROM place_reports pr WHERE pr.place_id = p.id)`.as(
          "report_count",
        ),
      ])
      .where("p.deleted_at", "is", null)

    if (visibility === "published") {
      query = query.where("p.published_at", "is not", null).where("p.status", "!=", "closed")
    } else if (visibility === "unpublished") {
      query = query.where("p.published_at", "is", null)
    } else if (visibility === "closed") {
      query = query.where("p.status", "=", "closed")
    }
    if (district && district !== "all") {
      query = query.where("p.district", "=", district)
    }
    if (category) {
      query = query.where("p.category", "=", category)
    }
    if (rawQ && rawQ.length > 0) {
      const q = rawQ.slice(0, ADMIN_CONSTANTS.SEARCH_QUERY_MAX_LEN)
      query = query.where(
        sql<boolean>`immutable_search_normalize(p.name || ' ' || p.address || ' ' || coalesce(p.district, '')) LIKE '%' || immutable_search_normalize(${q}) || '%'`,
      )
    }
    if (cursor) {
      query = query.where(
        sql<boolean>`(p.created_at, p.id) < (${cursor.createdAt}::timestamptz, ${cursor.id})`,
      )
    }

    const rows: PlaceAdminRow[] = await query
      .orderBy("p.created_at", "desc")
      .orderBy("p.id", "desc")
      .limit(ADMIN_CONSTANTS.PAGE_SIZE + 1)
      .execute()

    const page = rows.slice(0, ADMIN_CONSTANTS.PAGE_SIZE)
    const last = page.at(-1)
    const next =
      rows.length > ADMIN_CONSTANTS.PAGE_SIZE && last
        ? encodeCursor({ createdAt: last.created_at, id: last.id })
        : null

    return c.json({ items: page.map(toAdminPlaceDto), next })
  })

  router.patch("/admin/places/:id", requireRole("admin", "moderator"), async (c) => {
    const id = c.req.param("id")
    if (!SLUG_ID_RE.test(id)) throw new ApiError(404, "Không tìm thấy địa điểm")

    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = updateAdminPlaceInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
    }

    const actorId = c.get("userId")
    const ip = reqIp(c)
    const input = parsed.data

    const updatedDto = await prisma.$transaction(async (tx) => {
      const existing = await tx.place.findFirst({ where: { id, deletedAt: null } })
      if (!existing) throw new ApiError(404, "Không tìm thấy địa điểm")

      const now = new Date()
      const data: Prisma.PlaceUpdateInput = {
        moderatedBy: actorId,
        moderatedAt: now,
        moderationStatus: "edited",
      }
      const changes: Record<string, unknown> = {}

      if (input.published !== undefined) {
        data.publishedAt = input.published ? (existing.publishedAt ?? now) : null
        if ((existing.publishedAt !== null) !== input.published) {
          changes.published = input.published
        }
      }
      if (input.status !== undefined && input.status !== existing.status) {
        data.status = input.status
        changes.status = input.status
      }
      if (input.name !== undefined && input.name !== existing.name) {
        data.name = input.name
        changes.name = input.name
      }
      if (input.address !== undefined && input.address !== existing.address) {
        data.address = input.address
        changes.address = input.address
      }
      if (input.district !== undefined && input.district !== existing.district) {
        data.district = input.district || null
        changes.district = input.district || null
      }
      if (input.category !== undefined) {
        const nextCat = toPrismaCategory(input.category) as PrismaPlaceCategory
        if (nextCat !== existing.category) {
          data.category = nextCat
          changes.category = input.category
        }
      }
      if (input.priceLevel !== undefined && input.priceLevel !== existing.priceLevel) {
        data.priceLevel = input.priceLevel
        changes.priceLevel = input.priceLevel
      }
      if (input.lat !== undefined && input.lat !== existing.lat) {
        data.lat = input.lat
        changes.lat = input.lat
      }
      if (input.lng !== undefined && input.lng !== existing.lng) {
        data.lng = input.lng
        changes.lng = input.lng
      }
      if (input.moderationNote !== undefined) {
        data.moderationNote = input.moderationNote || null
        changes.moderationNote = input.moderationNote || null
      }
      if (input.description !== undefined && input.description !== existing.description) {
        data.description = input.description || null
        changes.description = input.description || null
      }
      if (input.phone !== undefined && input.phone !== existing.phone) {
        data.phone = input.phone || null
        changes.phone = input.phone || null
      }
      if (input.openingHours !== undefined && input.openingHours !== existing.openingHours) {
        data.openingHours = input.openingHours || null
        changes.openingHours = input.openingHours || null
      }
      if (input.imageUrl !== undefined) {
        const primaryImage = await tx.placeImage.findFirst({
          where: { placeId: id },
          orderBy: [{ position: "asc" }, { id: "asc" }],
          select: { id: true, uploadedById: true },
        })
        if (input.imageUrl) {
          if (primaryImage) {
            await tx.placeImage.update({
              where: { id: primaryImage.id },
              data: { url: input.imageUrl },
            })
          } else {
            await tx.placeImage.create({
              data: { placeId: id, url: input.imageUrl, position: 0 },
            })
          }
        } else if (primaryImage && primaryImage.uploadedById === null) {
          await tx.placeImage.delete({ where: { id: primaryImage.id } })
        }
        changes.imageUrl = input.imageUrl
      }
      if (input.tags !== undefined) {
        changes.tags = await replacePlaceTags(tx, id, input.tags)
      }

      const updated = await tx.place.update({
        where: { id },
        data,
        include: {
          _count: {
            select: {
              reviews: { where: { deletedAt: null } },
              reports: true,
            },
          },
        },
      })

      const nonVisibilityKeys = Object.keys(changes).filter(
        (key) => key !== "published" && key !== "moderationNote",
      )
      const action =
        changes.published !== undefined && nonVisibilityKeys.length === 0
          ? input.published
            ? "place.publish"
            : "place.unpublish"
          : "place.update"

      await recordAuditLog(
        {
          actorId,
          action,
          entity: "place",
          entityId: id,
          meta: { name: updated.name, changes },
          ip,
        },
        tx,
      )

      return toAdminPlaceDto({
        id: updated.id,
        name: updated.name,
        address: updated.address,
        district: updated.district,
        category: updated.category,
        price_level: updated.priceLevel,
        status: updated.status,
        lat: updated.lat,
        lng: updated.lng,
        published_at: updated.publishedAt,
        moderation_status: updated.moderationStatus,
        moderation_note: updated.moderationNote,
        moderated_at: updated.moderatedAt,
        review_count: updated._count.reviews,
        report_count: updated._count.reports,
        created_at: updated.createdAt,
      })
    })

    invalidateSuggestionCache()
    invalidatePlacesReadCaches()
    await enqueueEmbedPlace(id)
    return c.json(updatedDto)
  })

  router.post("/admin/places", requireRole("admin", "moderator"), async (c) => {
    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = createPlaceSubmissionInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
    }

    const actorId = c.get("userId")
    const ip = reqIp(c)
    const input = parsed.data

    const baseSlug = slugify(input.name)
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`

    const created = await prisma.$transaction(async (tx) => {
      const place = await tx.place.create({
        data: {
          id: slug,
          name: input.name,
          address: input.address,
          city: input.city,
          district: input.district ?? null,
          category: toPrismaCategory(input.category) as PrismaPlaceCategory,
          priceLevel: input.priceLevel ?? null,
          lat: input.lat ?? null,
          lng: input.lng ?? null,
          openingHours: input.openingHours ?? null,
          phone: input.phone ?? null,
          description: input.description ?? null,
          publishedAt: new Date(),
          status: "open",
          moderatedBy: actorId,
          moderatedAt: new Date(),
          moderationStatus: "approved",
        },
      })

      if (input.imageUrls && input.imageUrls.length > 0) {
        await tx.placeImage.createMany({
          data: input.imageUrls.map((url, pos) => ({
            placeId: place.id,
            url,
            position: pos,
          })),
        })
      }
      if (input.tags && input.tags.length > 0) {
        await replacePlaceTags(tx, place.id, input.tags)
      }

      await recordAuditLog(
        {
          actorId,
          action: "place.create",
          entity: "place",
          entityId: place.id,
          meta: { name: place.name },
          ip,
        },
        tx,
      )

      return place
    })

    invalidateSuggestionCache()
    invalidatePlacesReadCaches()
    await enqueueEmbedPlace(created.id)

    return c.json(
      toAdminPlaceDto({
        id: created.id,
        name: created.name,
        address: created.address,
        district: created.district,
        category: created.category,
        price_level: created.priceLevel,
        status: created.status,
        lat: created.lat,
        lng: created.lng,
        published_at: created.publishedAt,
        moderation_status: created.moderationStatus,
        moderation_note: created.moderationNote,
        moderated_at: created.moderatedAt,
        review_count: 0,
        report_count: 0,
        created_at: created.createdAt,
      }),
      201,
    )
  })
}
