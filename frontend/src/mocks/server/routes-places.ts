import type { Review } from "@/features/places/types/review"
import type { CollectionSummary } from "@/features/collections/types/collection"
import type { Page } from "@/types/api"
import { CURRENT_USER } from "../fixtures/users"
import { userSuggestionRoutes } from "../users-suggestions"
import {
  PLACES_PAGE_SIZE,
  db,
  toPlaceDto,
  findPlace,
  sortPublishedPlaces,
  paginate,
  isPubliclyVisible,
  listPublishedPlaces,
  suggestPlacesForCaption,
  listReviews,
  toCollectionDto,
  listMyCollections,
  createPlaceReport,
  createReview,
  deleteReview,
  createCollection,
  updateCollection,
  setCollectionLike,
  deleteCollection,
  setCollectionPlaces,
  notFound,
  query,
  type Route,
} from "./context"

export const placeMockRoutes: Route[] = [
  ...userSuggestionRoutes,
  {
    method: "get",
    pattern: /^\/places\/suggestions$/,
    handler: (config) => {
      const { q = "", limit = "3" } = query(config)
      return { suggestions: suggestPlacesForCaption(q, Number(limit)) }
    },
  },
  {
    method: "get",
    pattern: /^\/places$/,
    handler: (config) => {
      const {
        cursor,
        category,
        district,
        q,
        priceMax,
        openNow,
        excludeCategory,
        excludeDistrict,
        includeKeyword,
        excludeKeyword,
        sort,
        lat,
        lng,
      } = query(config)
      const matched = sortPublishedPlaces(
        listPublishedPlaces({
          category,
          district,
          q,
          priceMax,
          openNow,
          excludeCategory,
          excludeDistrict,
          includeKeyword,
          excludeKeyword,
        }),
        sort,
        lat,
        lng,
      )

      return {
        ...paginate(matched, cursor ?? null, PLACES_PAGE_SIZE),
        meta: { tookMs: 0, cacheHit: false, totalResults: matched.length },
      }
    },
  },
  {
    method: "get",

    pattern: /^\/places\/map$/,
    handler: (config) => {
      const {
        bbox,
        category,
        district,
        q,
        priceMax,
        openNow,
        excludeCategory,
        excludeDistrict,
        includeKeyword,
        excludeKeyword,
      } = query(config)

      const MAP_MAX_PLACES = 300
      const items = listPublishedPlaces({
        bbox,
        category,
        district,
        q,
        priceMax,
        openNow,
        excludeCategory,
        excludeDistrict,
        includeKeyword,
        excludeKeyword,
      })
      return { items: items.slice(0, MAP_MAX_PLACES), total: items.length }
    },
  },
  {
    method: "get",

    pattern: /^\/places\/saved$/,
    handler: (config) => {
      const { cursor } = query(config)

      const savedIds = new Set(
        db.collections
          .filter((collection) => collection.owner.id === CURRENT_USER.id)
          .flatMap((collection) => collection.placeIds),
      )
      const items = db.places
        .filter((place) => savedIds.has(place.id) && isPubliclyVisible(place))
        .map(toPlaceDto)
      return paginate(items, cursor ?? null, PLACES_PAGE_SIZE)
    },
  },
  {
    method: "get",

    pattern: /^\/places\/recommended$/,
    handler: (config) => {
      const { limit } = query(config)
      const size = Math.max(1, Math.min(20, Number(limit) || 6))
      const items = listPublishedPlaces({})
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, size)
        .map(toPlaceDto)
      return { items, next: null, meta: { tookMs: 0, cacheHit: false, totalResults: items.length } }
    },
  },
  {
    method: "get",
    pattern: /^\/places\/([^/]+)$/,
    handler: (config, [placeId]) => {
      const place = findPlace(placeId)
      if (!place || place.publishedAt === null) notFound(config, "Không tìm thấy địa điểm")
      return toPlaceDto(place)
    },
  },
  {
    method: "get",
    pattern: /^\/places\/([^/]+)\/reviews$/,
    handler: (config, [placeId]) => {
      const place = findPlace(placeId)
      if (!place || place.publishedAt === null) notFound(config, "Không tìm thấy địa điểm")
      return { items: listReviews(placeId), next: null } satisfies Page<Review>
    },
  },
  {
    method: "post",
    pattern: /^\/places\/([^/]+)\/reviews$/,
    handler: (config, [placeId]) => createReview(config, placeId),
  },
  {
    method: "delete",
    pattern: /^\/places\/([^/]+)\/reviews$/,
    handler: (config, [placeId]) => deleteReview(config, placeId),
  },
  {
    method: "post",
    pattern: /^\/places\/([^/]+)\/reports$/,
    handler: (config, [placeId]) => createPlaceReport(config, placeId),
  },
  {
    method: "get",
    pattern: /^\/collections$/,
    handler: (config) => {
      const { placeId } = query(config)
      return { items: listMyCollections(placeId), next: null } satisfies Page<CollectionSummary>
    },
  },
  {
    method: "post",
    pattern: /^\/collections$/,
    handler: (config) => createCollection(config),
  },
  {
    method: "get",
    pattern: /^\/collections\/([^/]+)$/,
    handler: (config, [collectionId]) => {
      const collection = db.collections.find((item) => item.id === collectionId)
      if (!collection) notFound(config, "Không tìm thấy bộ sưu tập")
      return toCollectionDto(collection)
    },
  },
  {
    method: "delete",
    pattern: /^\/collections\/([^/]+)$/,
    handler: (config, [collectionId]) => deleteCollection(config, collectionId),
  },
  {
    method: "patch",
    pattern: /^\/collections\/([^/]+)$/,
    handler: (config, [collectionId]) => updateCollection(config, collectionId),
  },
  {
    method: "post",
    pattern: /^\/collections\/([^/]+)\/like$/,
    handler: (config, [collectionId]) => setCollectionLike(config, collectionId, true),
  },
  {
    method: "delete",
    pattern: /^\/collections\/([^/]+)\/like$/,
    handler: (config, [collectionId]) => setCollectionLike(config, collectionId, false),
  },
  {
    method: "patch",
    pattern: /^\/collections\/([^/]+)\/places$/,
    handler: (config, [collectionId]) => setCollectionPlaces(config, collectionId),
  },
]
