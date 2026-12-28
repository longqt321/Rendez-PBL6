import { prisma } from "./prisma"
import { formatInitials } from "./profile"

export interface CommentRow {
  id: string
  post_id: string
  parent_id: string | null
  body: string
  created_at: Date
  author_id: string
  author_name: string
  author_handle: string
  parent_handle: string | null
  parent_deleted: boolean
  like_count: number
  liked_by_me: boolean
}

function buildCommentInclude(viewerId: string | null) {
  return {
    author: { select: { name: true, handle: true } },
    parent: {
      select: {
        deletedAt: true,
        author: { select: { handle: true } },
      },
    },
    _count: { select: { likes: true } },
    likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
  } as const
}

type PrismaCommentRecord = {
  id: string
  postId: string
  parentId: string | null
  body: string
  createdAt: Date
  authorId: string
  author: { name: string; handle: string }
  parent: { deletedAt: Date | null; author: { handle: string } } | null
  _count: { likes: number }
  likes?: { userId: string }[]
}

function toCommentRow(record: PrismaCommentRecord): CommentRow {
  return {
    id: record.id,
    post_id: record.postId,
    parent_id: record.parentId,
    body: record.body,
    created_at: record.createdAt,
    author_id: record.authorId,
    author_name: record.author.name,
    author_handle: record.author.handle,
    parent_handle: record.parent?.author.handle ?? null,
    parent_deleted: record.parent ? record.parent.deletedAt !== null : false,
    like_count: record._count.likes,
    liked_by_me: Array.isArray(record.likes) && record.likes.length > 0,
  }
}

export function toCommentDto(row: CommentRow, viewerId: string | null) {
  const parentAlive = row.parent_handle !== null && row.parent_deleted === false
  return {
    id: row.id,
    postId: row.post_id,
    author: {
      id: row.author_id,
      name: row.author_name,
      handle: row.author_handle,
      initials: formatInitials(row.author_name),
    },
    body: row.body,
    createdAt: row.created_at.toISOString(),
    likeCount: Number(row.like_count),
    likedByMe: row.liked_by_me,
    isMine: viewerId !== null && viewerId === row.author_id,
    parentId: row.parent_id,
    replyTo:
      row.parent_id === null || !parentAlive
        ? null
        : { commentId: row.parent_id, handle: row.parent_handle },
  }
}

export type CommentDto = ReturnType<typeof toCommentDto>

export type CommentSort = "new" | "top"

export function parseCommentSort(raw: string | undefined): CommentSort {
  return raw === "top" ? "top" : "new"
}

export async function listCommentsForPostPage(
  postId: string,
  viewerId: string | null,
  sort: CommentSort = "new",
  limit = 50,
  cursorId: string | null = null,
): Promise<{ items: CommentDto[]; next: string | null }> {
  if (cursorId) {
    const cursorParent = await prisma.comment.findFirst({
      where: { id: cursorId, postId, parentId: null, deletedAt: null },
      select: { id: true },
    })
    if (!cursorParent) return { items: [], next: null }
  }

  const parentRecords = await prisma.comment.findMany({
    where: { postId, parentId: null, deletedAt: null },
    include: {
      author: { select: { name: true, handle: true } },
      parent: { select: { deletedAt: true, author: { select: { handle: true } } } },
      _count: { select: { likes: true } },
      likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
    },
    orderBy:
      sort === "top"
        ? [{ likes: { _count: "desc" } }, { createdAt: "desc" }, { id: "desc" }]
        : [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
  })
  const hasMore = parentRecords.length > limit
  const parents = parentRecords.slice(0, limit)
  if (parents.length === 0) return { items: [], next: null }

  const parentIds = parents.map((parent) => parent.id)
  const replyRecords = await prisma.comment.findMany({
    where: { postId, parentId: { in: parentIds }, deletedAt: null },
    include: buildCommentInclude(viewerId),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  })

  const repliesByParent = new Map<string, CommentRow[]>()
  for (const record of replyRecords) {
    const row = toCommentRow(record)
    if (!row.parent_id) continue
    const list = repliesByParent.get(row.parent_id) ?? []
    list.push(row)
    repliesByParent.set(row.parent_id, list)
  }

  const items: CommentDto[] = []
  for (const parent of parents) {
    items.push(toCommentDto(toCommentRow(parent), viewerId))
    for (const reply of repliesByParent.get(parent.id) ?? []) {
      items.push(toCommentDto(reply, viewerId))
    }
  }
  const next = hasMore && parents.length > 0 ? parents[parents.length - 1]!.id : null
  return { items, next }
}

export async function listCommentsForPost(
  postId: string,
  viewerId: string | null,
  sort: CommentSort = "new",
  limit?: number,
): Promise<CommentDto[]> {
  const page = await listCommentsForPostPage(postId, viewerId, sort, limit ?? 50, null)
  return page.items
}

export async function findComment(id: string, viewerId: string | null): Promise<CommentDto | null> {
  const record = await prisma.comment.findFirst({
    where: { id, deletedAt: null },
    include: buildCommentInclude(viewerId),
  })
  return record ? toCommentDto(toCommentRow(record), viewerId) : null
}
