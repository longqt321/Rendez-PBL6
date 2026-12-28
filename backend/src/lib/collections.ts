import { prisma } from "./prisma"
import { formatInitials } from "./profile"

export interface CollectionRow {
  id: string
  name: string
  description: string
  is_private: boolean
  created_at: Date
  owner_id: string
  owner_name: string
  owner_handle: string
  like_count: number
  liked_by_me: boolean
  place_ids: string[]
  preview_places: Array<{ id: string; name: string; imageUrl: string | null; category: string }>
}

function buildCollectionInclude(viewerId: string | null) {
  return {
    owner: { select: { id: true, name: true, handle: true } },
    items: {
      select: {
        placeId: true,
        place: {
          select: {
            id: true,
            name: true,
            category: true,
            images: { select: { url: true }, orderBy: { position: "asc" as const }, take: 1 },
          },
        },
      },
      orderBy: { position: "asc" as const },
    },
    _count: { select: { likes: true } },
    likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
  } as const
}

type PrismaCollectionRecord = {
  id: string
  name: string
  description: string
  isPrivate: boolean
  createdAt: Date
  owner: { id: string; name: string; handle: string }
  items: {
    placeId: string
    place: {
      id: string
      name: string
      category: string
      images: { url: string }[]
    }
  }[]
  _count: { likes: number }
  likes?: { userId: string }[]
}

function toCollectionRow(record: PrismaCollectionRecord): CollectionRow {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    is_private: record.isPrivate,
    created_at: record.createdAt,
    owner_id: record.owner.id,
    owner_name: record.owner.name,
    owner_handle: record.owner.handle,
    like_count: record._count.likes,
    liked_by_me: Array.isArray(record.likes) && record.likes.length > 0,
    place_ids: record.items.map((item) => item.placeId),
    preview_places: record.items.slice(0, 3).map((item) => ({
      id: item.place.id,
      name: item.place.name,
      imageUrl: item.place.images[0]?.url ?? null,
      category: item.place.category,
    })),
  }
}

export function toCollectionDto(row: CollectionRow, viewerId: string | null) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPrivate: row.is_private,
    owner: {
      id: row.owner_id,
      name: row.owner_name,
      handle: row.owner_handle,
      initials: formatInitials(row.owner_name),
    },
    placeIds: row.place_ids,
    createdAt: row.created_at.toISOString(),
    isMine: viewerId !== null && viewerId === row.owner_id,
    likeCount: Number(row.like_count),
    likedByMe: row.liked_by_me,
  }
}

export function toCollectionSummary(row: CollectionRow, targetPlaceId?: string | null) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPrivate: row.is_private,
    placeCount: row.place_ids.length,
    previewPlaceIds: row.place_ids.slice(0, 3),
    previewPlaces: row.preview_places,
    createdAt: row.created_at.toISOString(),
    likeCount: Number(row.like_count),
    likedByMe: row.liked_by_me,

    ...(targetPlaceId ? { containsPlace: row.place_ids.includes(targetPlaceId) } : {}),
  }
}

export const DEFAULT_COLLECTION_LIMIT = 50
const MAX_COLLECTION_LIMIT = 100

export async function listCollectionsOfOwner(
  ownerId: string,
  viewerId: string | null,
  limit: number = DEFAULT_COLLECTION_LIMIT,
): Promise<CollectionRow[]> {
  const safeLimit = Number.isFinite(limit)
    ? Math.min(MAX_COLLECTION_LIMIT, Math.max(1, Math.trunc(limit)))
    : DEFAULT_COLLECTION_LIMIT

  const records = await prisma.collection.findMany({
    where: {
      ownerId,
      deletedAt: null,
      ...(viewerId === ownerId ? {} : { isPrivate: false }),
    },
    include: buildCollectionInclude(viewerId),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: safeLimit,
  })
  return records.map((record) => toCollectionRow(record as PrismaCollectionRecord))
}

export async function findCollection(
  id: string,
  viewerId: string | null,
): Promise<CollectionRow | null> {
  const record = await prisma.collection.findFirst({
    where: {
      id,
      deletedAt: null,
      OR: [{ isPrivate: false }, ...(viewerId ? [{ ownerId: viewerId }] : [])],
    },
    include: buildCollectionInclude(viewerId),
  })
  return record ? toCollectionRow(record) : null
}

export async function findCollectionById(
  id: string,
  viewerId: string | null,
): Promise<CollectionRow | null> {
  const record = await prisma.collection.findFirst({
    where: { id, deletedAt: null },
    include: buildCollectionInclude(viewerId),
  })
  return record ? toCollectionRow(record) : null
}
