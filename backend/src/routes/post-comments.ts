import type { Hono } from "hono"
import { z } from "zod"
import { MAX_REVIEW_CONTENT_LENGTH } from "@rendez/schema"
import type { AppEnv } from "../app"
import { UUID_ID_RE, decodeCursor, encodeCursor, requireUuid } from "../lib/cursor"
import { ApiError } from "../lib/errors"
import { prisma } from "../lib/prisma"
import { findComment, listCommentsForPostPage, parseCommentSort } from "../lib/comments"
import { createActorNotification } from "../lib/notifications"
import { rateLimit } from "../lib/rate-limit"
import { getViewer, requireAuth } from "../lib/session"
import { recordEvent } from "../lib/interaction-events"

const DEFAULT_COMMENTS_LIMIT = 50
const MAX_COMMENTS_LIMIT = 100

const LIKE_RATE_LIMIT = rateLimit({ scope: "like", limit: 30, windowSeconds: 60, byUser: true })
const COMMENT_RATE_LIMIT = rateLimit({
  scope: "comment",
  limit: 10,
  windowSeconds: 60,
  byUser: true,
})

const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Nội dung bình luận trống").max(MAX_REVIEW_CONTENT_LENGTH),
  parentId: z.string().uuid().nullable().optional(),
})

const toggleSchema = z.object({
  liked: z.boolean().optional(),
})

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<unknown> {
  return c.req.json().catch(() => null)
}

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, fallback: string): T {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? fallback)
  return parsed.data
}

async function requireVisiblePost(
  postId: string,
  viewerId: string | null,
): Promise<{ id: string; authorId: string; placeId: string | null }> {
  const post = await prisma.post.findFirst({
    where: { id: postId, deletedAt: null },
    select: {
      id: true,
      authorId: true,
      placeId: true,
      author: { select: { privateProfile: true } },
    },
  })
  if (!post || (post.author.privateProfile && post.authorId !== viewerId)) {
    throw new ApiError(404, "Không tìm thấy bài đăng")
  }
  return { id: post.id, authorId: post.authorId, placeId: post.placeId }
}

export function registerPostCommentRoutes(
  router: Hono<AppEnv>,
  actorOf: (userId: string) => Promise<{ id: string; name: string }>,
  invalidatePublicPosts: () => void = () => {},
): void {
  router.get("/posts/:id/comments", async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const viewer = await getViewer(c)
    await requireVisiblePost(postId, viewer?.id ?? null)

    const rawLimit = Number(c.req.query("limit") ?? DEFAULT_COMMENTS_LIMIT)
    const limit = Number.isFinite(rawLimit)
      ? Math.min(MAX_COMMENTS_LIMIT, Math.max(1, Math.trunc(rawLimit)))
      : DEFAULT_COMMENTS_LIMIT

    const rawCursor = c.req.query("cursor")
    const cursor = rawCursor ? decodeCursor(rawCursor, UUID_ID_RE) : null
    if (rawCursor && !cursor) throw new ApiError(400, "Cursor không hợp lệ")
    const sort = parseCommentSort(c.req.query("sort"))
    const page = await listCommentsForPostPage(
      postId,
      viewer?.id ?? null,
      sort,
      limit,
      cursor?.id ?? null,
    )
    return c.json({
      items: page.items,
      next: page.next ? encodeCursor({ createdAt: new Date(0), id: page.next }) : null,
    })
  })

  router.post("/posts/:id/comments", requireAuth, COMMENT_RATE_LIMIT, async (c) => {
    const postId = requireUuid(c.req.param("id"), "Không tìm thấy bài đăng")
    const userId = c.get("userId")
    const input = parseOrThrow(createCommentSchema, await readJson(c), "Dữ liệu không hợp lệ")

    const post = await requireVisiblePost(postId, userId)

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
    invalidatePublicPosts()
    await recordEvent({ eventType: "comment_created", userId, postId, placeId: post.placeId })
    return c.json(comment, 201)
  })

  router.patch("/comments/:id/like", requireAuth, LIKE_RATE_LIMIT, async (c) => {
    const commentId = requireUuid(c.req.param("id"), "Không tìm thấy bình luận")
    const userId = c.get("userId")
    const input = parseOrThrow(toggleSchema, await readJson(c), "Dữ liệu không hợp lệ")

    const comment = await prisma.comment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: {
        id: true,
        post: { select: { authorId: true, author: { select: { privateProfile: true } } } },
      },
    })
    if (!comment || (comment.post.author.privateProfile && comment.post.authorId !== userId)) {
      throw new ApiError(404, "Không tìm thấy bình luận")
    }

    const existing = await prisma.commentLike.findUnique({
      where: { commentId_userId: { commentId, userId } },
    })
    const liked = input.liked ?? existing === null

    if (liked && !existing) {
      await prisma.commentLike.createMany({ data: [{ commentId, userId }], skipDuplicates: true })
    }
    if (!liked && existing) {
      await prisma.commentLike.deleteMany({ where: { commentId, userId } })
    }

    const updated = await findComment(commentId, userId)
    if (!updated) throw new ApiError(404, "Không tìm thấy bình luận")
    return c.json(updated)
  })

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
    invalidatePublicPosts()

    return c.json({ deleted: true })
  })
}
