import { Hono } from "hono"
import { z } from "zod"
import {
  MAX_REPORT_DETAIL_LENGTH,
  PLACE_REPORT_REASONS,
  reviewTierSchema,
  upsertReviewInputSchema,
  type ReviewTier,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import { requireUuid } from "../lib/cursor"
import { ApiError, isUniqueViolation } from "../lib/errors"
import { idempotency } from "../lib/idempotency"
import { db, sql } from "../lib/kysely"
import { prisma } from "../lib/prisma"
import { toApiReportReason, toPrismaReportReason } from "../lib/enums"
import { formatInitials } from "../lib/profile"
import { getViewer, requireAuth } from "../lib/session"
import { recordEvent } from "../lib/interaction-events"
import { createSystemNotification } from "../lib/notifications"
import { invalidatePlacesReadCaches } from "./places"
import { canViewPrivateContent } from "../lib/users"
import { localMediaBaseUrl } from "../lib/media-storage"
import { validateProfileImageUrl } from "@rendez/schema"
import { invalidateSuggestionCache } from "../lib/suggestions"
import { rateLimit } from "../lib/rate-limit"

const reportInputSchema = z.object({
  reason: z.enum(PLACE_REPORT_REASONS),
  detail: z.string().trim().max(MAX_REPORT_DETAIL_LENGTH).optional(),
})

const DEFAULT_REVIEW_LIMIT = 50
const MAX_REVIEW_LIMIT = 100

interface ReviewRow {
  id: string
  place_id: string
  tier: ReviewTier
  content: string
  recommended_dishes: string[]
  quick_tags: string[]
  created_at: Date
  author_id: string
  author_name: string
  author_handle: string
  author_review_count: number
  images?: string[]
  helpful_count?: number
  helpful_by_me?: boolean
}

function baseReviewsQuery(viewerId?: string | null) {
  return db
    .selectFrom("reviews as r")
    .innerJoin("users as u", "u.id", "r.author_id")
    .select([
      "r.id",
      "r.place_id",
      sql<ReviewTier>`r.tier::text`.as("tier"),
      "r.content",
      "r.recommended_dishes",
      "r.quick_tags",
      "r.created_at",
      "u.id as author_id",
      "u.name as author_name",
      "u.handle as author_handle",
      sql<number>`(SELECT COUNT(*)::int FROM reviews r2 WHERE r2.author_id = u.id AND r2.deleted_at IS NULL)`.as(
        "author_review_count",
      ),
      sql<
        string[]
      >`COALESCE((SELECT ARRAY_AGG(ri.url ORDER BY ri.position) FROM review_images ri WHERE ri.review_id = r.id), ARRAY[]::text[])`.as(
        "images",
      ),
      sql<number>`(SELECT COUNT(*)::int FROM review_helpful_votes rhv WHERE rhv.review_id = r.id)`.as(
        "helpful_count",
      ),
      sql<boolean>`${viewerId ? sql`EXISTS (SELECT 1 FROM review_helpful_votes rhv WHERE rhv.review_id = r.id AND rhv.user_id = ${viewerId}::uuid)` : sql`false`}`.as(
        "helpful_by_me",
      ),
    ])
    .where(
      viewerId
        ? sql<boolean>`(u.private_profile = false OR u.id = ${viewerId}::uuid)`
        : sql<boolean>`u.private_profile = false`,
    )
}

function toReviewDto(
  row: ReviewRow,
  viewerId: string | null,
  followedAuthorIds: ReadonlySet<string> = new Set(),
) {
  return {
    id: row.id,
    placeId: row.place_id,
    author: {
      id: row.author_id,
      name: row.author_name,
      handle: row.author_handle,
      initials: formatInitials(row.author_name),
    },
    tier: row.tier,
    content: row.content,
    recommendedDishes: row.recommended_dishes ?? [],
    quickTags: row.quick_tags ?? [],
    authorReviewCount: row.author_review_count,
    images: row.images ?? [],
    helpfulCount: Number(row.helpful_count ?? 0),
    helpfulByMe: Boolean(row.helpful_by_me),
    isFollowingAuthor: followedAuthorIds.has(row.author_id),
    createdAt: row.created_at.toISOString(),
    isMine: viewerId !== null && viewerId === row.author_id,
  }
}

function dedupeDishes(dishes: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of dishes) {
    const clean = raw.trim()
    const key = clean.toLowerCase()
    if (!clean || seen.has(key)) continue
    seen.add(key)
    out.push(clean)
  }
  return out
}

async function requirePublicPlace(placeId: string): Promise<void> {
  const place = await prisma.place.findFirst({
    where: {
      id: placeId,
      publishedAt: { not: null },
      deletedAt: null,
      status: { not: "closed" },
    },
    select: { id: true },
  })
  if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")
}

export function createReviewsRouter() {
  const router = new Hono<AppEnv>()

  router.get("/places/:id/reviews", async (c) => {
    const placeId = c.req.param("id")
    await requirePublicPlace(placeId)

    const rawLimit = Number(c.req.query("limit") ?? DEFAULT_REVIEW_LIMIT)
    const limit = Number.isFinite(rawLimit)
      ? Math.min(MAX_REVIEW_LIMIT, Math.max(1, Math.trunc(rawLimit)))
      : DEFAULT_REVIEW_LIMIT

    const rawTier = c.req.query("tier")
    const parsedTier = rawTier ? reviewTierSchema.safeParse(rawTier) : null
    if (parsedTier && !parsedTier.success) {
      throw new ApiError(400, "Mức đánh giá không hợp lệ")
    }
    const viewer = await getViewer(c)
    const viewerId = viewer?.id ?? null

    let reviewQuery = baseReviewsQuery(viewerId)
      .where("r.place_id", "=", placeId)
      .where("r.deleted_at", "is", null)
    if (parsedTier?.success) {
      reviewQuery = reviewQuery.where("r.tier", "=", parsedTier.data)
    }
    const rows: ReviewRow[] = await reviewQuery
      .orderBy("r.created_at", "desc")
      .orderBy("r.id", "desc")
      .limit(limit)
      .execute()

    const followedAuthorIds = new Set<string>()
    if (viewerId && rows.length > 0) {
      const authorIds = [...new Set(rows.map((r) => r.author_id))]
      const follows = await prisma.follow.findMany({
        where: { followerId: viewerId, followingId: { in: authorIds } },
        select: { followingId: true },
      })
      for (const f of follows) followedAuthorIds.add(f.followingId)
    }
    return c.json({
      items: rows.map((row) => toReviewDto(row, viewerId, followedAuthorIds)),
      next: null,
    })
  })

  router.post(
    "/places/:id/reviews",
    requireAuth,
    rateLimit({ scope: "review-write", limit: 20, windowSeconds: 3600, byUser: true }),
    idempotency(),
    async (c) => {
      const placeId = c.req.param("id")
      await requirePublicPlace(placeId)

      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = upsertReviewInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
      }

      const userId = c.get("userId")
      const data = {
        tier: parsed.data.tier,
        content: parsed.data.content,
        recommendedDishes: dedupeDishes(parsed.data.recommendedDishes),
        quickTags: [...new Set(parsed.data.quickTags.map((t) => t.trim()).filter(Boolean))],
        deletedAt: null,
      }
      const imageUrls = parsed.data.imageUrls ?? []
      const publicBaseUrl = localMediaBaseUrl()
      for (const url of imageUrls) {
        const check = validateProfileImageUrl(url, {
          userId,
          folder: "places",
          publicBaseUrl,
        })
        if (!check.ok) throw new ApiError(400, check.message)
      }

      let review: { id: string } | null = null
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          review = await prisma.$transaction(async (tx) => {
            const existing = await tx.review.findFirst({
              where: { placeId, authorId: userId, deletedAt: null },
              select: { id: true },
            })
            const reviewRecord = existing
              ? await tx.review.update({
                  where: { id: existing.id },
                  data,
                  select: { id: true },
                })
              : await tx.review.create({
                  data: { placeId, authorId: userId, ...data },
                  select: { id: true },
                })

            await tx.reviewImage.deleteMany({ where: { reviewId: reviewRecord.id } })
            if (imageUrls.length > 0) {
              await tx.reviewImage.createMany({
                data: imageUrls.map((url, pos) => ({
                  reviewId: reviewRecord.id,
                  url,
                  position: pos,
                })),
              })
            }

            return reviewRecord
          })
          break
        } catch (err) {
          if (!isUniqueViolation(err) || attempt > 0) throw err
        }
      }
      if (!review) throw new ApiError(409, "Không lưu được đánh giá, thử lại")
      invalidatePlacesReadCaches()
      invalidateSuggestionCache()

      const row = await baseReviewsQuery(userId).where("r.id", "=", review.id).executeTakeFirst()
      if (!row) throw new ApiError(500, "Không lưu được đánh giá")
      await recordEvent({ eventType: "review_created", userId, placeId })
      return c.json(toReviewDto(row, userId), 201)
    },
  )

  router.post(
    "/reviews/:id/helpful",
    requireAuth,
    rateLimit({ scope: "review-helpful", limit: 60, windowSeconds: 60, byUser: true }),
    async (c) => {
      const reviewId = requireUuid(c.req.param("id"), "Không tìm thấy đánh giá")
      const userId = c.get("userId")

      const review = await prisma.review.findUnique({
        where: { id: reviewId, deletedAt: null },
        select: { id: true, authorId: true, placeId: true },
      })
      if (!review) throw new ApiError(404, "Không tìm thấy đánh giá")

      const existing = await prisma.reviewHelpfulVote.findUnique({
        where: { reviewId_userId: { reviewId, userId } },
      })

      let helpfulByMe: boolean
      if (existing) {
        await prisma.reviewHelpfulVote.deleteMany({
          where: { reviewId, userId },
        })
        helpfulByMe = false
      } else {
        try {
          await prisma.reviewHelpfulVote.create({
            data: { reviewId, userId },
          })
          if (review.authorId !== userId) {
            await createSystemNotification({
              userId: review.authorId,
              title: "Đánh giá hữu ích",
              body: "Một thành viên thấy đánh giá của bạn hữu ích!",
            })
          }
        } catch (err) {
          if (!isUniqueViolation(err)) throw err
        }
        helpfulByMe = true
      }

      const helpfulCount = await prisma.reviewHelpfulVote.count({
        where: { reviewId },
      })

      return c.json({ helpfulCount, helpfulByMe })
    },
  )

  router.get("/users/:handle/reviews", async (c) => {
    const handle = c.req.param("handle")
    const user = await prisma.user.findFirst({
      where: { handle: { equals: handle, mode: "insensitive" }, deletedAt: null },
      select: { id: true, privateProfile: true },
    })
    if (!user) throw new ApiError(404, "Không tìm thấy người dùng")

    const viewer = await getViewer(c)
    const viewerId = viewer?.id ?? null
    if (!canViewPrivateContent(user.id, user.privateProfile, viewerId)) {
      throw new ApiError(403, "Hồ sơ này ở chế độ riêng tư")
    }

    const rows: ReviewRow[] = await baseReviewsQuery(viewerId)
      .where("r.author_id", "=", user.id)
      .where("r.deleted_at", "is", null)
      .orderBy("r.created_at", "desc")
      .limit(50)
      .execute()

    return c.json({
      items: rows.map((row) => toReviewDto(row, viewerId)),
    })
  })

  router.delete(
    "/places/:id/reviews",
    requireAuth,
    rateLimit({ scope: "review-delete", limit: 20, windowSeconds: 3600, byUser: true }),
    async (c) => {
      const placeId = c.req.param("id")
      await requirePublicPlace(placeId)

      const userId = c.get("userId")
      const existing = await prisma.review.findFirst({
        where: { placeId, authorId: userId, deletedAt: null },
        select: { id: true },
      })
      if (!existing) {
        throw new ApiError(404, "Không tìm thấy đánh giá")
      }

      await prisma.review.update({
        where: { id: existing.id },
        data: { deletedAt: new Date() },
      })
      invalidatePlacesReadCaches()
      invalidateSuggestionCache()

      return c.body(null, 204)
    },
  )

  router.post(
    "/places/:id/reports",
    requireAuth,
    rateLimit({ scope: "place-report", limit: 10, windowSeconds: 3600, byUser: true }),
    async (c) => {
      const placeId = c.req.param("id")
      await requirePublicPlace(placeId)

      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = reportInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message ?? "Lý do báo cáo không hợp lệ")
      }

      const detail = parsed.data.detail && parsed.data.detail.length > 0 ? parsed.data.detail : null
      if (parsed.data.reason === "other" && detail === null) {
        throw new ApiError(400, "Lý do khác cần mô tả cụ thể")
      }

      const userId = c.get("userId")
      const duplicate = await prisma.placeReport.findUnique({
        where: {
          placeId_reason_reporterId: {
            placeId,
            reason: toPrismaReportReason(parsed.data.reason),
            reporterId: userId,
          },
        },
        select: { id: true },
      })
      if (duplicate) {
        throw new ApiError(400, "Bạn đã gửi báo cáo với lý do này cho địa điểm này rồi")
      }

      const report = await prisma.placeReport
        .create({
          data: {
            placeId,
            reporterId: userId,
            reason: toPrismaReportReason(parsed.data.reason),
            detail,
          },
          select: { id: true, placeId: true, reason: true, detail: true, createdAt: true },
        })
        .catch((error: unknown) => {
          if (isUniqueViolation(error)) {
            throw new ApiError(400, "Bạn đã gửi báo cáo với lý do này cho địa điểm này rồi")
          }
          throw error
        })

      if (parsed.data.reason === "closed") {
        const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
        const closedCount = await prisma.placeReport.count({
          where: {
            placeId,
            reason: "closed",
            status: { in: ["pending", "reviewed"] },
            createdAt: { gte: fourteenDaysAgo },
          },
        })
        if (closedCount >= 3) {
          const suspended = await prisma.place.updateMany({
            where: { id: placeId, status: "open" },
            data: {
              status: "unknown",
              moderationStatus: "auto_suspended_closed_quorum",
            },
          })
          if (suspended.count > 0) {
            invalidatePlacesReadCaches()
            invalidateSuggestionCache()
          }
        }
      }

      return c.json(
        {
          id: report.id,
          placeId: report.placeId,
          reason: toApiReportReason(report.reason),
          detail: report.detail,
          createdAt: report.createdAt.toISOString(),
        },
        201,
      )
    },
  )

  return router
}
