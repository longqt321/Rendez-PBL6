import type { InternalAxiosRequestConfig } from "axios"
import type { Collection, CollectionSummary } from "@/features/collections/types/collection"
import { MAX_COLLECTION_DESCRIPTION_LENGTH, MAX_COLLECTION_NAME_LENGTH } from "@rendez/schema"
import { ME } from "../fixtures/users"
import type { MockCollection } from "../types"
import { db, findPlace, nextCollectionSeq } from "./db-core"
import { badRequest, forbidden, notFound, parseBody } from "./http-utils"

export function toCollectionDto(collection: MockCollection): Collection {
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description,
    isPrivate: collection.isPrivate,
    owner: collection.owner,
    placeIds: [...collection.placeIds],
    createdAt: collection.createdAt,
    isMine: collection.owner.id === ME.id,
    likeCount: collection.likeCount,
    likedByMe: collection.likedByMe,
  }
}

export function toCollectionSummary(
  collection: MockCollection,
  targetPlaceId?: string,
): CollectionSummary {
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description,
    isPrivate: collection.isPrivate,
    placeCount: collection.placeIds.length,
    previewPlaceIds: collection.placeIds.slice(0, 3),
    previewPlaces: collection.placeIds.slice(0, 3).map((id) => {
      const place = db.places.find((item) => item.id === id)
      return place
        ? {
            id: place.id,
            name: place.name,
            imageUrl: place.imageUrl ?? null,
            category: place.category,
          }
        : { id, name: "Địa điểm", imageUrl: null, category: "cafe" }
    }),
    createdAt: collection.createdAt,
    likeCount: collection.likeCount,
    likedByMe: collection.likedByMe,
    ...(targetPlaceId ? { containsPlace: collection.placeIds.includes(targetPlaceId) } : {}),
  }
}

export function listMyCollections(targetPlaceId?: string): CollectionSummary[] {
  return db.collections
    .filter((collection) => collection.owner.id === ME.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => toCollectionSummary(c, targetPlaceId))
}

export function createCollection(config: InternalAxiosRequestConfig): Collection {
  const body = parseBody<{ name?: unknown; description?: unknown; isPrivate?: unknown }>(config)
  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (name.length === 0) badRequest(config, "Tên bộ sưu tập trống")
  if (name.length > MAX_COLLECTION_NAME_LENGTH) {
    badRequest(config, `Tên bộ sưu tập tối đa ${MAX_COLLECTION_NAME_LENGTH} ký tự`)
  }
  const description = typeof body.description === "string" ? body.description.trim() : ""
  if (description.length > MAX_COLLECTION_DESCRIPTION_LENGTH) {
    badRequest(config, `Mô tả tối đa ${MAX_COLLECTION_DESCRIPTION_LENGTH} ký tự`)
  }

  const collection: MockCollection = {
    id: `c-new-${nextCollectionSeq()}`,
    name,
    description,
    isPrivate: body.isPrivate === true,
    owner: ME,
    placeIds: [],
    createdAt: new Date().toISOString(),
    likeCount: 0,
    likedByMe: false,
  }
  db.collections.push(collection)
  return toCollectionDto(collection)
}

export function updateCollection(
  config: InternalAxiosRequestConfig,
  collectionId: string,
): Collection {
  const collection = db.collections.find((item) => item.id === collectionId)
  if (!collection) notFound(config, "Không tìm thấy bộ sưu tập")
  if (collection.owner.id !== ME.id) forbidden(config, "Không phải bộ sưu tập của bạn")

  const body = parseBody<{ name?: unknown; description?: unknown; isPrivate?: unknown }>(config)

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : ""
    if (name.length === 0) badRequest(config, "Tên bộ sưu tập trống")
    if (name.length > MAX_COLLECTION_NAME_LENGTH) {
      badRequest(config, `Tên bộ sưu tập tối đa ${MAX_COLLECTION_NAME_LENGTH} ký tự`)
    }
    collection.name = name
  }

  if (body.description !== undefined) {
    const description = typeof body.description === "string" ? body.description.trim() : ""
    if (description.length > MAX_COLLECTION_DESCRIPTION_LENGTH) {
      badRequest(config, `Mô tả tối đa ${MAX_COLLECTION_DESCRIPTION_LENGTH} ký tự`)
    }
    collection.description = description
  }

  if (body.isPrivate !== undefined) {
    collection.isPrivate = body.isPrivate === true
  }

  return toCollectionDto(collection)
}

export function setCollectionLike(
  config: InternalAxiosRequestConfig,
  collectionId: string,
  liked: boolean,
): Collection {
  const collection = db.collections.find((item) => item.id === collectionId)
  if (!collection) notFound(config, "Không tìm thấy bộ sưu tập")
  if (collection.isPrivate && collection.owner.id !== ME.id) {
    notFound(config, "Không tìm thấy bộ sưu tập")
  }
  if (collection.owner.id === ME.id) badRequest(config, "Không thể thả tim bộ sưu tập của mình")

  if (liked !== collection.likedByMe) {
    collection.likedByMe = liked
    collection.likeCount += liked ? 1 : -1
  }
  return toCollectionDto(collection)
}

export function listUserCollections(handle: string): CollectionSummary[] {
  const user = Object.values(db.users).find((item) => item.handle === handle)
  if (!user) throw new Error("Không tìm thấy người dùng")

  return db.collections
    .filter((collection) => collection.owner.id === user.id)
    .filter((collection) => !collection.isPrivate || user.id === ME.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((collection) => toCollectionSummary(collection))
}

export function deleteCollection(
  config: InternalAxiosRequestConfig,
  collectionId: string,
): boolean {
  const index = db.collections.findIndex((item) => item.id === collectionId)
  if (index === -1) notFound(config, "Không tìm thấy bộ sưu tập")
  if (db.collections[index].owner.id !== ME.id) forbidden(config, "Không phải bộ sưu tập của bạn")
  db.collections.splice(index, 1)
  return true
}

export function setCollectionPlaces(
  config: InternalAxiosRequestConfig,
  collectionId: string,
): Collection {
  const collection = db.collections.find((item) => item.id === collectionId)
  if (!collection) notFound(config, "Không tìm thấy bộ sưu tập")
  if (collection.owner.id !== ME.id) forbidden(config, "Không phải bộ sưu tập của bạn")

  const body = parseBody<{ placeId?: unknown; member?: unknown }>(config)
  const placeId = typeof body.placeId === "string" ? body.placeId : ""
  if (!findPlace(placeId)) notFound(config, "Không tìm thấy địa điểm")
  const member = body.member !== false

  if (member && !collection.placeIds.includes(placeId)) {
    collection.placeIds.push(placeId)
  } else if (!member) {
    collection.placeIds = collection.placeIds.filter((id) => id !== placeId)
  }
  return toCollectionDto(collection)
}
