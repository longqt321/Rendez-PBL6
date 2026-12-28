import { Hono } from "hono"
import {
  createPlaceSubmissionInputSchema,
  reviewPlaceSubmissionInputSchema,
  validateProfileImageUrl,
  type PlaceSubmission,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import type { PlaceCategory as PrismaPlaceCategory } from "../../generated/prisma/client"
import { ApiError } from "../lib/errors"
import { prisma } from "../lib/prisma"
import { enqueueEmbedPlace } from "../lib/queue"
import { requireAuth, requireRole } from "../lib/session"
import { toApiCategory, toPrismaCategory } from "../lib/enums"
import { createSystemNotification } from "../lib/notifications"
import { slugify } from "../lib/slug"
import { requireUuid } from "../lib/cursor"
import { rateLimit } from "../lib/rate-limit"
import { localMediaBaseUrl } from "../lib/media-storage"
import { invalidateSuggestionCache } from "../lib/suggestions"
import { invalidatePlacesReadCaches } from "./places"

function toSubmissionDto(row: {
  id: string
  submitterId: string
  submitter?: { name: string } | null
  name: string
  address: string
  city: string
  district: string | null
  category: string
  priceLevel: number | null
  lat: number | null
  lng: number | null
  openingHours: string | null
  phone: string | null
  description: string | null
  tags: string[]
  imageUrls: string[]
  status: string
  reviewerId: string | null
  reviewNote: string | null
  createdPlaceId: string | null
  createdAt: Date
  updatedAt: Date
}): PlaceSubmission {
  return {
    id: row.id,
    submitterId: row.submitterId,
    ...(row.submitter?.name ? { submitterName: row.submitter.name } : {}),
    name: row.name,
    address: row.address,
    city: row.city,
    ...(row.district ? { district: row.district } : {}),
    category: toApiCategory(row.category),
    priceLevel: row.priceLevel as 1 | 2 | 3 | null,
    ...(row.lat !== null ? { lat: row.lat } : {}),
    ...(row.lng !== null ? { lng: row.lng } : {}),
    ...(row.openingHours ? { openingHours: row.openingHours } : {}),
    ...(row.phone ? { phone: row.phone } : {}),
    ...(row.description ? { description: row.description } : {}),
    tags: row.tags,
    imageUrls: row.imageUrls,
    status: row.status as "pending" | "reviewed" | "dismissed",
    ...(row.reviewerId ? { reviewerId: row.reviewerId } : {}),
    ...(row.reviewNote ? { reviewNote: row.reviewNote } : {}),
    ...(row.createdPlaceId ? { createdPlaceId: row.createdPlaceId } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function validateSubmissionImageUrls(urls: readonly string[], userId: string): void {
  const publicBaseUrl = localMediaBaseUrl()
  for (const rawUrl of urls) {
    let parsedUrl: URL
    try {
      parsedUrl = new URL(rawUrl)
    } catch {
      throw new ApiError(400, "URL ảnh không hợp lệ")
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      throw new ApiError(400, "URL ảnh phải bắt đầu bằng http:// hoặc https://")
    }
    if (parsedUrl.username || parsedUrl.password) {
      throw new ApiError(400, "URL ảnh không được chứa thông tin đăng nhập")
    }
    if (rawUrl.startsWith(publicBaseUrl)) {
      const check = validateProfileImageUrl(rawUrl, {
        userId,
        folder: "places",
        publicBaseUrl,
      })
      if (!check.ok) throw new ApiError(400, check.message)
      continue
    }
    const host = parsedUrl.hostname.toLowerCase()
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local")
    ) {
      throw new ApiError(400, "URL ảnh phải trỏ đến tên miền công khai")
    }
  }
}

export function createSubmissionsRouter() {
  const router = new Hono<AppEnv>()

  router.post(
    "/places/submissions",
    requireAuth,
    rateLimit({ scope: "place-submission", limit: 20, windowSeconds: 3600, byUser: true }),
    async (c) => {
      const userId = c.get("userId")
      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = createPlaceSubmissionInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
      }

      const input = parsed.data
      if (input.imageUrls && input.imageUrls.length > 0) {
        validateSubmissionImageUrls(input.imageUrls, userId)
      }
      const created = await prisma.placeSubmission.create({
        data: {
          submitterId: userId,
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
          tags: input.tags,
          imageUrls: input.imageUrls,
          status: "pending",
        },
      })

      return c.json(toSubmissionDto(created), 201)
    },
  )

  router.get("/me/submissions", requireAuth, async (c) => {
    const userId = c.get("userId")
    const rows = await prisma.placeSubmission.findMany({
      where: { submitterId: userId },
      orderBy: { createdAt: "desc" },
    })
    return c.json({ items: rows.map(toSubmissionDto) })
  })

  router.get("/admin/submissions", requireRole("admin", "moderator"), async (c) => {
    const status = c.req.query("status")
    const validStatus =
      status === "reviewed" || status === "dismissed" || status === "pending" ? status : undefined

    const rows = await prisma.placeSubmission.findMany({
      where: validStatus ? { status: validStatus } : undefined,
      include: {
        submitter: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    })
    return c.json({ items: rows.map(toSubmissionDto) })
  })

  router.patch(
    "/admin/submissions/:id",
    requireRole("admin", "moderator"),
    rateLimit({ scope: "admin-submission-review", limit: 120, windowSeconds: 60, byUser: true }),
    async (c) => {
      const id = requireUuid(c.req.param("id"), "Không tìm thấy đề xuất")
      const reviewerId = c.get("userId")

      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = reviewPlaceSubmissionInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
      }

      const { status, reviewNote } = parsed.data

      const result = await prisma.$transaction(async (tx) => {
        const submission = await tx.placeSubmission.findUnique({
          where: { id },
        })
        if (!submission) throw new ApiError(404, "Không tìm thấy đề xuất")

        let createdPlaceId: string | null = submission.createdPlaceId
        let shouldEmbed = false
        let placeVisibilityChanged = false

        if (status === "reviewed" && !createdPlaceId) {
          const baseSlug = slugify(submission.name)
          const slug = `${baseSlug}-${submission.id.slice(0, 6)}`

          const newPlace = await tx.place.create({
            data: {
              id: slug,
              name: submission.name,
              address: submission.address,
              city: submission.city,
              district: submission.district,
              category: submission.category,
              priceLevel: submission.priceLevel,
              lat: submission.lat,
              lng: submission.lng,
              openingHours: submission.openingHours,
              phone: submission.phone,
              description: submission.description,
              publishedAt: new Date(),
              status: "open",
              moderatedBy: reviewerId,
              moderatedAt: new Date(),
              moderationStatus: "approved",
            },
          })
          createdPlaceId = newPlace.id
          shouldEmbed = true
          placeVisibilityChanged = true

          if (submission.imageUrls.length > 0) {
            await tx.placeImage.createMany({
              data: submission.imageUrls.map((url, pos) => ({
                placeId: newPlace.id,
                url,
                position: pos,
              })),
            })
          }

          const tagNames = [...new Set(submission.tags.map((tag) => tag.trim()).filter(Boolean))]
          const tagRows: { tagId: string; position: number }[] = []
          for (const [position, name] of tagNames.entries()) {
            const tag = await tx.tag.upsert({
              where: { name },
              create: { name },
              update: {},
              select: { id: true },
            })
            tagRows.push({ tagId: tag.id, position })
          }
          if (tagRows.length > 0) {
            await tx.placeTag.createMany({
              data: tagRows.map((row) => ({
                placeId: newPlace.id,
                tagId: row.tagId,
                position: row.position,
              })),
            })
          }
        } else if (status === "reviewed" && createdPlaceId) {
          const republished = await tx.place.updateMany({
            where: { id: createdPlaceId, publishedAt: null, deletedAt: null },
            data: { publishedAt: new Date(), moderationStatus: "approved" },
          })
          if (republished.count > 0) {
            placeVisibilityChanged = true
            shouldEmbed = true
          }
        } else if (status === "dismissed" && createdPlaceId) {
          const unpublished = await tx.place.updateMany({
            where: { id: createdPlaceId, publishedAt: { not: null } },
            data: { publishedAt: null, moderationStatus: "dismissed" },
          })
          if (unpublished.count > 0) placeVisibilityChanged = true
        }

        const updated = await tx.placeSubmission.update({
          where: { id },
          data: {
            status,
            reviewerId,
            reviewNote: reviewNote ?? null,
            createdPlaceId,
          },
        })

        const notify =
          submission.status === status
            ? null
            : status === "reviewed"
              ? {
                  userId: submission.submitterId,
                  title: "Đề xuất địa điểm đã được duyệt",
                  body: `Địa điểm "${submission.name}" do bạn đề xuất đã được ban quản trị phê duyệt và đăng tải!`,
                }
              : {
                  userId: submission.submitterId,
                  title: "Đề xuất địa điểm chưa được duyệt",
                  body: `Địa điểm "${submission.name}" bạn đề xuất chưa được duyệt: ${reviewNote || "Chưa đạt tiêu chuẩn cộng đồng"}`,
                }

        return { updated, notify, shouldEmbed, placeVisibilityChanged }
      })

      if (result.notify) {
        await createSystemNotification(result.notify)
      }
      if (result.placeVisibilityChanged) {
        invalidateSuggestionCache()
        invalidatePlacesReadCaches()
      }
      if (result.shouldEmbed && result.updated.createdPlaceId) {
        await enqueueEmbedPlace(result.updated.createdPlaceId)
      }

      return c.json(toSubmissionDto(result.updated))
    },
  )

  return router
}
