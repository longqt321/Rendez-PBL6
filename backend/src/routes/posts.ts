import { Hono } from "hono"
import { z } from "zod"
import {
  MAX_CAPTION_LENGTH,
  MIN_CAPTION_LENGTH,
  MAX_POST_IMAGE_URL_LENGTH,
  MAX_POST_IMAGES,
  MAX_REVIEW_CONTENT_LENGTH,
  updatePostInputSchema,
  validatePostImageUrls,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import { env } from "../env"
import { UUID_ID_RE, decodeCursor, encodeCursor, requireUuid } from "../lib/cursor"
import { createTtlCache } from "../lib/http-cache"
import { isLocalMediaFallbackEnabled, localMediaBaseUrl } from "../lib/media-storage"
import { ApiError } from "../lib/errors"
import { idempotency } from "../lib/idempotency"
import { prisma } from "../lib/prisma"
import { findPost, listPosts, type PostFilter } from "../lib/posts"
import { findComment, listCommentsForPost, parseCommentSort } from "../lib/comments"
import { createActorNotification } from "../lib/notifications"
import { enqueuePlaceDetect } from "../lib/queue"
import { invalidateSuggestionCache } from "../lib/suggestions"
import { invalidatePlacesReadCaches } from "./places"
import { rateLimit } from "../lib/rate-limit"
import { getViewer, requireAuth } from "../lib/session"
import { recordEvent } from "../lib/interaction-events"

const POSTS_PAGE_SIZE = 5

const publicPostsCache = createTtlCache<Awaited<ReturnType<typeof listPosts>>>({
  ttlMs: 10_000,
  maxEntries: 200,
  namespace: "posts-public",
})

const DEFAULT_COMMENTS_LIMIT = 50
const MAX_COMMENTS_LIMIT = 100

const LIKE_RATE_LIMIT = rateLimit({ scope: "like", limit: 30, windowSeconds: 60, byUser: true })
const COMMENT_RATE_LIMIT = rateLimit({
  scope: "comment",
  limit: 10,
  windowSeconds: 60,
  byUser: true,
})

const createPostSchema = z.object({
  caption: z.string().trim().min(MIN_CAPTION_LENGTH).max(MAX_CAPTION_LENGTH),
  placeId: z.string().min(1).nullable().optional(),
  images: z
    .array(z.string().min(1).max(MAX_POST_IMAGE_URL_LENGTH, "URL ảnh quá dài"))
    .max(MAX_POST_IMAGES, `Tối đa ${MAX_POST_IMAGES} ảnh mỗi bài đăng`)
    .optional(),
})

/**
 * Ảnh bài đăng phải do CHÍNH người gọi tải lên thư mục `posts/<userId>/` của
 * bucket. Logic kiểm URL nằm chung `@rendez/schema` (`validatePostImageUrls`)
 * để mock server dùng đúng một nguồn; hàm này chỉ thêm phần phụ thuộc env.
 *
 * Trả mảng rỗng khi client không gửi ảnh — request không ảnh không bị ảnh
 * hưởng bởi việc R2 chưa cấu hình.
 */
function validatePostImages(images: string[] | undefined, userId: string): string[] {
  const localFallback = isLocalMediaFallbackEnabled()
  const hasR2Public = env.r2Configured && env.R2_PUBLIC_BASE_URL.length > 0

  if (images && images.length > 0 && !hasR2Public && !localFallback) {
    throw new ApiError(400, "Tính năng ảnh chưa được cấu hình")
  }

  const fallbackBaseUrl = localFallback ? localMediaBaseUrl() : undefined
  const publicBaseUrl = hasR2Public ? env.R2_PUBLIC_BASE_URL : (fallbackBaseUrl ?? "")

  const result = validatePostImageUrls(images, {
    userId,
    publicBaseUrl,
    fallbackBaseUrl,
  })
  if (!result.ok) throw new ApiError(400, result.message)

  return result.images
}

const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Nội dung bình luận trống").max(MAX_REVIEW_CONTENT_LENGTH),
  parentId: z.string().uuid().nullable().optional(),
})

const toggleSchema = z.object({ liked: z.boolean().optional() })
const saveSchema = z.object({ saved: z.boolean().optional() })

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<unknown> {
  return c.req.json().catch(() => null)
}

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, fallback: string): T {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? fallback)
  return parsed.data
}

export function createPostsRouter() {
  const router = new Hono<AppEnv>()

  /** Feed công khai; `mine`/`saved`/`following` cần đăng nhập. */
  router.get("/posts", async (c) => {
    const rawFilter = c.req.query("filter") ?? "all"
    if (!["all", "unplaced", "mine", "saved", "following"].includes(rawFilter)) {
      throw new ApiError(400, "Bộ lọc không hợp lệ")
    }
    const filter = rawFilter as PostFilter

    const viewer = await getViewer(c)
    if ((filter === "mine" || filter === "saved" || filter === "following") && !viewer) {
      throw new ApiError(401, "Chưa đăng nhập")
    }

    const rawCursor = c.req.query("cursor")
    const cursor = rawCursor ? decodeCursor(rawCursor, UUID_ID_RE) : null
    if (rawCursor && !cursor) throw new ApiError(400, "Cursor không hợp lệ")

    const q = c.req.query("q")?.trim() || undefined
    const isPublicFeed = !viewer && (filter === "all" || filter === "unplaced")
    const page = isPublicFeed
      ? await (async () => {
          const { value, hit } = await publicPostsCache.getWithStatus(
            `${filter}:${q ?? ""}:${rawCursor ?? ""}`,
            () =>
              listPosts({
                filter,
                q,
                viewerId: null,
                cursor,
                pageSize: POSTS_PAGE_SIZE,
              }),
          )
          c.set("cacheHit", hit)
          return value
        })()
      : await listPosts({
          filter,
          q,
          viewerId: viewer?.id ?? null,
          cursor,
          pageSize: POSTS_PAGE_SIZE,
        })

    return c.json({
      items: page.items,
      next: page.next ? encodeCursor(page.next) : null,
    })
  })

  router.post(
    "/posts",
    requireAuth,
    // 30 bài/giờ/user — chống spam bài; đăng bài bình thường không chạm ngưỡng.
    rateLimit({ scope: "posts-create", limit: 30, windowSeconds: 3600, byUser: true }),
    // Chống double-submit: cùng `Idempotency-Key` → replay bài đã tạo (K2).
    idempotency(),
    async (c) => {
      const input = parseOrThrow(createPostSchema, await readJson(c), "Dữ liệu không hợp lệ")
      const userId = c.get("userId")

      if (input.placeId) {
        const place = await prisma.place.findFirst({
          where: { id: input.placeId, deletedAt: null },
          select: { id: true },
        })
        if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")
      }

      const images = validatePostImages(input.images, userId)

      const created = await prisma.post.create({
        data: {
          authorId: userId,
          caption: input.caption,
          placeId: input.placeId ?? null,
          // Bài + ảnh trong MỘT transaction: không có bài "nửa vời" khi insert ảnh lỗi.
          images: {
            create: images.map((url, position) => ({ url, position })),
          },
        },
        select: { id: true },
      })

      const post = await findPost(created.id, userId)
      if (!post) throw new ApiError(500, "Không tạo được bài đăng")

      publicPostsCache.clear()

      // Bài chưa gắn địa điểm → đẩy job phát hiện ngay (cron 5 phút là lưới an toàn).
      if (!input.placeId) await enqueuePlaceDetect(created.id)

      return c.json(post, 201)
    },
  )

  router.get("/posts/:id", async (c) => {
    const id = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const viewer = await getViewer(c)
    const post = await findPost(id, viewer?.id ?? null)
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")
    return c.json(post)
  })

  /**
   * Xoá CỨNG bài đăng của chính mình (FE đã có dialog xác nhận).
   *
   * Dữ liệu liên quan do khoá ngoại `ON DELETE CASCADE` của schema Prisma dọn
   * (comments + comment_likes, post_likes, post_saves, post_images,
   * place_suggestion_notifications); `interaction_events.post_id` là
   * `ON DELETE SET NULL` nên log tương tác được giữ lại. Bảng `notifications`
   * chỉ trỏ tới bài qua payload JSONB (không FK) → phải xoá tay trong CÙNG
   * transaction, nếu không người nhận bấm vào sẽ gặp bài 404.
   *
   * Repo không có role admin (User không có cột role) → chỉ chủ bài được xoá.
   */
  router.delete("/posts/:id", requireAuth, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const userId = c.get("userId")

    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true, authorId: true, placeId: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")
    if (post.authorId !== userId) throw new ApiError(403, "Không phải bài đăng của bạn")

    await prisma.$transaction([
      prisma.notification.deleteMany({
        where: { payload: { path: ["postId"], equals: postId } },
      }),
      prisma.post.delete({ where: { id: postId } }),
    ])

    publicPostsCache.clear()

    return c.body(null, 204)
  })

  /** Sửa nội dung bài đăng và/hoặc ghim/bỏ ghim lên trang cá nhân của chính chủ. */
  router.patch("/posts/:id", requireAuth, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const parsed = updatePostInputSchema.safeParse(await readJson(c))
    if (!parsed.success) throw new ApiError(400, "Dữ liệu cập nhật bài đăng không hợp lệ")
    const userId = c.get("userId")

    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true, authorId: true, placeId: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")
    if (post.authorId !== userId) throw new ApiError(403, "Không phải bài đăng của bạn")

    const data: { caption?: string; pinnedAt?: Date | null } = {}
    if (parsed.data.caption !== undefined) data.caption = parsed.data.caption
    if (parsed.data.pinned !== undefined) data.pinnedAt = parsed.data.pinned ? new Date() : null

    await prisma.post.update({ where: { id: postId }, data })
    publicPostsCache.clear()
    const updated = await findPost(postId, userId)
    if (!updated) throw new ApiError(404, "Không tìm thấy bài đăng")
    return c.json(updated)
  })

  /**
   * Gắn, đổi hoặc gỡ địa điểm của bài đăng — side effects A7.3 trong MỘT transaction:
   * gán placeId (hoặc `null` để gỡ địa điểm), publish place nếu chưa bị Admin gỡ,
   * đánh dấu đã đọc mọi thông báo đề xuất của bài này.
   */
  router.patch("/posts/:id/place", requireAuth, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    // Hợp đồng mock: thiếu `placeId` trả 404 "Thiếu placeId" (cho phép `placeId: null` để gỡ địa điểm).
    const parsed = z.object({ placeId: z.string().min(1).nullable() }).safeParse(await readJson(c))
    if (!parsed.success) throw new ApiError(404, "Thiếu placeId")
    const placeId = parsed.data.placeId
    const userId = c.get("userId")

    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true, authorId: true, placeId: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")
    if (post.authorId !== userId) throw new ApiError(403, "Không phải bài đăng của bạn")

    let shouldPublishPlace = false
    if (placeId !== null) {
      const place = await prisma.place.findFirst({
        where: { id: placeId, deletedAt: null },
        select: { id: true, publishedAt: true, moderationStatus: true },
      })
      if (!place || place.moderationStatus === "unpublish") {
        throw new ApiError(404, "Không tìm thấy địa điểm")
      }
      shouldPublishPlace = place.publishedAt === null
    }

    await prisma.$transaction([
      prisma.post.update({ where: { id: postId }, data: { placeId } }),
      ...(placeId !== null && shouldPublishPlace
        ? [prisma.place.update({ where: { id: placeId }, data: { publishedAt: new Date() } })]
        : []),
      prisma.notification.updateMany({
        where: {
          // Thông báo đề xuất thuộc về TÁC GIẢ bài, không phải người gọi.
          userId: post.authorId,
          type: "place_suggestion",
          payload: { path: ["postId"], equals: postId },
        },
        data: { readAt: new Date() },
      }),
    ])

    // Luôn xoá cache đọc địa điểm khi bài viết gắn/đổi/gỡ địa điểm (cập nhật bài & media của quán).
    if (shouldPublishPlace) {
      invalidateSuggestionCache()
    }
    invalidatePlacesReadCaches()
    publicPostsCache.clear()

    const updated = await findPost(postId, userId)
    if (!updated) throw new ApiError(404, "Không tìm thấy bài đăng")
    return c.json(updated)
  })

  /** Like idempotent — gửi `liked` để đặt trạng thái, bỏ trống thì đảo. */
  router.patch("/posts/:id/like", requireAuth, LIKE_RATE_LIMIT, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const userId = c.get("userId")
    const input = parseOrThrow(toggleSchema, await readJson(c), "Dữ liệu không hợp lệ")

    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true, authorId: true, placeId: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")

    const existing = await prisma.postLike.findUnique({
      where: { postId_userId: { postId, userId } },
    })
    const liked = input.liked ?? existing === null

    if (liked && !existing) {
      // `skipDuplicates` = nguyên tử: hai request like song song không làm
      // request thứ hai ném P2002 → 500; chỉ request tạo được mới thông báo.
      const { count } = await prisma.postLike.createMany({
        data: [{ postId, userId }],
        skipDuplicates: true,
      })
      if (count > 0) {
        await createActorNotification({
          userId: post.authorId,
          kind: "like",
          actor: await actorOf(userId),
          postId,
        })
      }
    } else if (!liked && existing) {
      await prisma.postLike.deleteMany({ where: { postId, userId } })
    }

    if (liked) await recordEvent({ eventType: "post_like", userId, postId, placeId: post.placeId })

    const updated = await findPost(postId, userId)
    if (!updated) throw new ApiError(404, "Không tìm thấy bài đăng")
    return c.json(updated)
  })

  /** Lưu/bỏ lưu idempotent. */
  router.patch("/posts/:id/save", requireAuth, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const userId = c.get("userId")
    const input = parseOrThrow(saveSchema, await readJson(c), "Dữ liệu không hợp lệ")

    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true, placeId: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")

    const existing = await prisma.postSave.findUnique({
      where: { postId_userId: { postId, userId } },
    })
    const saved = input.saved ?? existing === null

    if (saved && !existing) {
      await prisma.postSave.createMany({ data: [{ postId, userId }], skipDuplicates: true })
    }
    if (!saved && existing) {
      await prisma.postSave.deleteMany({ where: { postId, userId } })
    }

    if (saved) await recordEvent({ eventType: "post_save", userId, postId, placeId: post.placeId })

    const updated = await findPost(postId, userId)
    if (!updated) throw new ApiError(404, "Không tìm thấy bài đăng")
    return c.json(updated)
  })

  router.get("/posts/:id/comments", async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")

    // `limit` parse an toàn như routes/places.ts: số lạ (NaN) coi như mặc định,
    // kẹp trong khoảng [1, MAX_COMMENTS_LIMIT]. Shape response giữ nguyên `{ items }`.
    const rawLimit = Number(c.req.query("limit") ?? DEFAULT_COMMENTS_LIMIT)
    const limit = Number.isFinite(rawLimit)
      ? Math.min(MAX_COMMENTS_LIMIT, Math.max(1, Math.trunc(rawLimit)))
      : DEFAULT_COMMENTS_LIMIT

    const viewer = await getViewer(c)
    const sort = parseCommentSort(c.req.query("sort"))
    const items = await listCommentsForPost(postId, viewer?.id ?? null, sort, limit)
    return c.json({ items, next: null })
  })

  router.post("/posts/:id/comments", requireAuth, COMMENT_RATE_LIMIT, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const userId = c.get("userId")
    const input = parseOrThrow(createCommentSchema, await readJson(c), "Dữ liệu không hợp lệ")

    const post = await prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      select: { id: true, authorId: true, placeId: true },
    })
    if (!post) throw new ApiError(404, "Không tìm thấy bài đăng")

    let parentAuthorId: string | null = null
    if (input.parentId) {
      const parent = await prisma.comment.findFirst({
        where: { id: input.parentId, postId, deletedAt: null },
        select: { id: true, parentId: true, authorId: true },
      })
      if (!parent) throw new ApiError(404, "Không tìm thấy bình luận gốc")
      if (parent.parentId !== null) throw new ApiError(400, "Chỉ hỗ trợ trả lời 1 cấp")
      parentAuthorId = parent.authorId
    }

    const created = await prisma.comment.create({
      data: { postId, authorId: userId, body: input.body, parentId: input.parentId ?? null },
      select: { id: true },
    })

    const actor = await actorOf(userId)
    const excerpt = input.body.slice(0, 120)
    await createActorNotification({
      userId: post.authorId,
      kind: "comment",
      actor,
      postId,
      excerpt,
    })
    if (parentAuthorId && parentAuthorId !== post.authorId) {
      await createActorNotification({
        userId: parentAuthorId,
        kind: "comment",
        actor,
        postId,
        excerpt,
      })
    }

    const comment = await findComment(created.id, userId)
    if (!comment) throw new ApiError(500, "Không tạo được bình luận")
    await recordEvent({ eventType: "comment_created", userId, postId, placeId: post.placeId })
    return c.json(comment, 201)
  })

  router.patch("/comments/:id/like", requireAuth, LIKE_RATE_LIMIT, async (c) => {
    const commentId = requireUuid(c.req.param("id"), "Không tìm thấy bình luận")
    const userId = c.get("userId")
    const input = parseOrThrow(toggleSchema, await readJson(c), "Dữ liệu không hợp lệ")

    const comment = await prisma.comment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: { id: true },
    })
    if (!comment) throw new ApiError(404, "Không tìm thấy bình luận")

    const existing = await prisma.commentLike.findUnique({
      where: { commentId_userId: { commentId, userId } },
    })
    const liked = input.liked ?? existing === null

    if (liked && !existing) {
      await prisma.commentLike.createMany({ data: [{ commentId, userId }], skipDuplicates: true })
    }
    if (!liked && existing) {
      await prisma.commentLike.delete({ where: { commentId_userId: { commentId, userId } } })
    }

    const updated = await findComment(commentId, userId)
    if (!updated) throw new ApiError(404, "Không tìm thấy bình luận")
    return c.json(updated)
  })

  /**
   * Xoá mềm bình luận của chính mình — reply cũng bị ẩn theo (A7.6).
   * `commentCount` của bài tính lại bằng COUNT ở mọi lần đọc (D3) nên không
   * phải trừ tay như mock.
   */
  router.delete("/comments/:id", requireAuth, async (c) => {
    const commentId = requireUuid(c.req.param("id"), "Không tìm thấy bình luận")
    const userId = c.get("userId")

    const comment = await prisma.comment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: { id: true, authorId: true },
    })
    if (!comment) throw new ApiError(404, "Không tìm thấy bình luận")
    if (comment.authorId !== userId) throw new ApiError(403, "Không phải bình luận của bạn")

    const now = new Date()
    await prisma.$transaction([
      prisma.comment.update({ where: { id: commentId }, data: { deletedAt: now } }),
      prisma.comment.updateMany({
        where: { parentId: commentId, deletedAt: null },
        data: { deletedAt: now },
      }),
    ])

    return c.json({ deleted: true })
  })

  return router
}

/** Thông tin tác giả cho payload thông báo — một query, không cache ngầm. */
async function actorOf(userId: string): Promise<{ id: string; name: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true },
  })
  if (!user) throw new ApiError(401, "Chưa đăng nhập")
  return user
}
