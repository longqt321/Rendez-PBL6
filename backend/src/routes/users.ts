import { stripSearchQuery } from "@rendez/schema"
import { Hono } from "hono"
import type { AppEnv } from "../app"
import { UUID_ID_RE, decodeCursor, encodeCursor } from "../lib/cursor"
import { ApiError } from "../lib/errors"
import { db, sql } from "../lib/kysely"
import { prisma } from "../lib/prisma"
import { toUserProfile } from "../lib/profile"
import { listCollectionsOfOwner, toCollectionSummary } from "../lib/collections"
import { createActorNotification } from "../lib/notifications"
import { listPosts } from "../lib/posts"
import { getViewer, requireAuth } from "../lib/session"
import {
  canViewPrivateContent,
  findProfileByHandle,
  findProfileById,
  setFollow,
} from "../lib/users"
import { jsonWithCache, noStore } from "../lib/http-cache"
import { suggestUsersToFollow } from "../lib/user-suggestions"
import { rateLimit } from "../lib/rate-limit"

const USERS_PAGE_SIZE = 20
const PROFILE_POSTS_PAGE_SIZE = 5

const FOLLOW_RATE_LIMIT = rateLimit({ scope: "follow", limit: 20, windowSeconds: 60, byUser: true })

export function createUsersRouter() {
  const router = new Hono<AppEnv>()

  router.get("/users", async (c) => {
    const rawCursor = c.req.query("cursor")
    const cursor = rawCursor ? decodeCursor(rawCursor, UUID_ID_RE) : null
    if (rawCursor && !cursor) throw new ApiError(400, "Cursor không hợp lệ")

    const q = stripSearchQuery(c.req.query("q"))
    let baseQuery = db.selectFrom("users as u").where("u.deleted_at", "is", null)
    if (q.length > 0) {
      const needle = sql<string>`'%' || immutable_search_normalize(${q}) || '%'`
      baseQuery = baseQuery.where(
        sql<boolean>`(immutable_search_normalize(u.name) LIKE ${needle} OR immutable_search_normalize(u.handle) LIKE ${needle})`,
      )
    }

    let listQuery = baseQuery.select([
      "u.id",
      "u.name",
      "u.handle",
      "u.bio",
      "u.location",
      "u.avatar_url",
      "u.cover_url",
      "u.private_profile",
      "u.created_at",
    ])
    if (cursor) {
      listQuery = listQuery.where(
        sql<boolean>`(u.created_at, u.id) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`,
      )
    }

    const startedAt = performance.now()
    const [rows, countRow] = await Promise.all([
      listQuery
        .orderBy("u.created_at", "desc")
        .orderBy("u.id", "desc")
        .limit(USERS_PAGE_SIZE + 1)
        .execute(),
      baseQuery.select(sql<number>`COUNT(*)::int`.as("count")).executeTakeFirst(),
    ])
    const tookMs = Math.round(performance.now() - startedAt)
    const countRows = countRow ? [countRow] : []

    const page = rows.slice(0, USERS_PAGE_SIZE)
    const last = page.at(-1)
    const pageIds = page.map((user) => user.id)
    const viewer = await getViewer(c)
    const viewerId = viewer?.id ?? null

    const [postCounts, followerCounts, followingCounts, followedRows] = await Promise.all([
      prisma.post.groupBy({
        by: ["authorId"],
        where: { authorId: { in: pageIds }, deletedAt: null },
        _count: { authorId: true },
      }),
      prisma.follow.groupBy({
        by: ["followingId"],
        where: { followingId: { in: pageIds } },
        _count: { followingId: true },
      }),
      prisma.follow.groupBy({
        by: ["followerId"],
        where: { followerId: { in: pageIds } },
        _count: { followerId: true },
      }),
      viewerId
        ? prisma.follow.findMany({
            where: { followerId: viewerId, followingId: { in: pageIds } },
            select: { followingId: true },
          })
        : Promise.resolve([]),
    ])
    const postByUser = new Map(postCounts.map((row) => [row.authorId, row._count.authorId]))
    const followerByUser = new Map(
      followerCounts.map((row) => [row.followingId, row._count.followingId]),
    )
    const followingByUser = new Map(
      followingCounts.map((row) => [row.followerId, row._count.followerId]),
    )
    const followedIds = new Set(followedRows.map((row) => row.followingId))

    return c.json({
      items: page.map((user) =>
        toUserProfile(
          {
            id: user.id,
            name: user.name,
            handle: user.handle,
            bio: user.bio,
            location: user.location,
            avatarUrl: user.avatar_url,
            coverUrl: user.cover_url,
            privateProfile: user.private_profile,
            createdAt: user.created_at,
          },
          viewerId,
          {
            postCount: postByUser.get(user.id) ?? 0,
            followerCount: followerByUser.get(user.id) ?? 0,
            followingCount: followingByUser.get(user.id) ?? 0,
            followedByMe: followedIds.has(user.id),
          },
        ),
      ),
      next:
        rows.length > USERS_PAGE_SIZE && last
          ? encodeCursor({ createdAt: last.created_at, id: last.id })
          : null,
      meta: {
        tookMs,

        cacheHit: false,
        totalResults: Number(countRows[0]?.count ?? 0),
      },
    })
  })

  router.get("/users/suggestions", requireAuth, async (c) => {
    const startedAt = performance.now()
    const items = await suggestUsersToFollow(c.get("userId"))
    const tookMs = Math.round(performance.now() - startedAt)

    return noStore(c, {
      items,
      next: null,
      meta: { tookMs, cacheHit: false, totalResults: items.length },
    })
  })

  router.get("/users/:handle", async (c) => {
    const handle = c.req.param("handle")
    const viewer = await getViewer(c)
    const profile = await findProfileByHandle(handle, viewer?.id ?? null)
    if (!profile) throw new ApiError(404, "Không tìm thấy người dùng")

    return jsonWithCache(c, profile, { maxAge: 15, scope: "private" })
  })

  router.get("/users/:handle/posts", async (c) => {
    const handle = c.req.param("handle")
    const viewer = await getViewer(c)
    const viewerId = viewer?.id ?? null
    const profile = await findProfileByHandle(handle, viewerId)
    if (!profile) throw new ApiError(404, "Không tìm thấy người dùng")

    if (!canViewPrivateContent(profile.id, profile.privateProfile, viewerId)) {
      throw new ApiError(403, "Hồ sơ này ở chế độ riêng tư")
    }

    const tab = c.req.query("tab") ?? "posts"
    const rawCursor = c.req.query("cursor")
    const cursor = rawCursor ? decodeCursor(rawCursor, UUID_ID_RE) : null
    if (rawCursor && !cursor) throw new ApiError(400, "Cursor không hợp lệ")

    if (tab === "saved" || tab === "pinned") {
      if (profile.id !== viewerId) return c.json({ items: [], next: null })
      const page = await listPosts({
        filter: "all",
        viewerId,
        ...(tab === "saved" ? { savedOf: profile.id } : { pinnedOf: profile.id }),
        cursor,
        pageSize: PROFILE_POSTS_PAGE_SIZE,
      })
      return c.json({ items: page.items, next: page.next ? encodeCursor(page.next) : null })
    }

    const page = await listPosts({
      filter: "all",
      viewerId,
      authorId: profile.id,
      cursor,
      pageSize: PROFILE_POSTS_PAGE_SIZE,
    })
    return c.json({ items: page.items, next: page.next ? encodeCursor(page.next) : null })
  })

  router.get("/users/:handle/collections", async (c) => {
    const handle = c.req.param("handle")
    const viewer = await getViewer(c)
    const viewerId = viewer?.id ?? null
    const profile = await findProfileByHandle(handle, viewerId)
    if (!profile) throw new ApiError(404, "Không tìm thấy người dùng")

    if (!canViewPrivateContent(profile.id, profile.privateProfile, viewerId)) {
      throw new ApiError(403, "Hồ sơ này ở chế độ riêng tư")
    }

    const rows = await listCollectionsOfOwner(profile.id, viewerId)
    return c.json({ items: rows.map((row) => toCollectionSummary(row)), next: null })
  })

  async function toggleFollow(c: Parameters<typeof getViewer>[0], followed: boolean) {
    const handle = c.req.param("handle") ?? ""
    const viewerId = c.get("userId")
    const profile = await findProfileByHandle(handle, viewerId)
    if (!profile) throw new ApiError(404, "Không tìm thấy người dùng")
    if (profile.id === viewerId) throw new ApiError(400, "Không thể tự theo dõi chính mình")

    const created = await setFollow(viewerId, profile.id, followed)
    if (followed && created) {
      const actor = await prisma.user.findUnique({
        where: { id: viewerId },
        select: { id: true, name: true },
      })
      if (actor) {
        await createActorNotification({ userId: profile.id, kind: "follow", actor })
      }
    }

    const updated = await findProfileById(profile.id, viewerId)
    if (!updated) throw new ApiError(404, "Không tìm thấy người dùng")
    return c.json(updated)
  }

  router.post("/users/:handle/follow", requireAuth, FOLLOW_RATE_LIMIT, (c) => toggleFollow(c, true))
  router.delete("/users/:handle/follow", requireAuth, FOLLOW_RATE_LIMIT, (c) =>
    toggleFollow(c, false),
  )

  router.post("/users/:handle/block", requireAuth, async (c) => {
    const handle = c.req.param("handle")
    const userId = c.get("userId")
    const targetUser = await prisma.user.findFirst({
      where: { handle: { equals: handle, mode: "insensitive" } },
      select: { id: true },
    })
    if (!targetUser) throw new ApiError(404, "Không tìm thấy người dùng")
    if (targetUser.id === userId) throw new ApiError(400, "Không thể tự chặn chính mình")

    await prisma.$transaction(async (tx) => {
      await tx.userBlock.upsert({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: targetUser.id } },
        create: { blockerId: userId, blockedId: targetUser.id },
        update: {},
      })

      await tx.follow.deleteMany({
        where: {
          OR: [
            { followerId: userId, followingId: targetUser.id },
            { followerId: targetUser.id, followingId: userId },
          ],
        },
      })
    })

    return c.json({ ok: true, blocked: true })
  })

  router.delete("/users/:handle/block", requireAuth, async (c) => {
    const handle = c.req.param("handle")
    const userId = c.get("userId")
    const targetUser = await prisma.user.findFirst({
      where: { handle: { equals: handle, mode: "insensitive" } },
      select: { id: true },
    })
    if (!targetUser) throw new ApiError(404, "Không tìm thấy người dùng")

    await prisma.userBlock.deleteMany({
      where: { blockerId: userId, blockedId: targetUser.id },
    })

    return c.json({ ok: true, blocked: false })
  })

  router.get("/me/notification-prefs", requireAuth, async (c) => {
    const userId = c.get("userId")
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPrefs: true },
    })
    return c.json({ prefs: user?.notificationPrefs ?? {} })
  })

  router.patch("/me/notification-prefs", requireAuth, async (c) => {
    const userId = c.get("userId")
    const raw = await c.req.json<unknown>().catch(() => null)
    const current = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPrefs: true },
    })
    const existing = (current?.notificationPrefs as Record<string, boolean> | null) ?? {}
    const patchEntries: Record<string, boolean> = {}
    if (typeof raw === "object" && raw !== null) {
      for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof val === "boolean") {
          patchEntries[key] = val
        }
      }
    }
    const updated: Record<string, boolean> = { ...existing, ...patchEntries }

    await prisma.user.update({
      where: { id: userId },
      data: { notificationPrefs: updated },
    })

    return c.json({ prefs: updated })
  })

  return router
}
