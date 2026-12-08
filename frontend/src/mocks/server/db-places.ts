import type { Place, PlaceCategory, PlaceSuggestion } from "@/features/places/types/place"
import { calculateDistanceKm } from "@/features/places/lib/danang-districts"
import type { Post } from "@/features/social/types/post"
import type { Page } from "@/types/api"
import { isOpenNow, parseNaturalFilterQuery } from "@rendez/schema"
import type { MockPlace } from "../fixtures/cold-start-places"
import { rankPlaceSuggestions } from "../ranking"
import { normalizeText } from "../text"
import {
  db,
  findPlace,
  nextNotificationSeq,
  notifiedPostIds,
  toPlaceDto,
  toPlaceSummary,
  toPostDto,
} from "./db-core"

export function sortPublishedPlaces(
  items: Place[],
  sort?: string,
  lat?: string,
  lng?: string,
): Place[] {
  if (sort === "distance") {
    const latN = Number(lat)
    const lngN = Number(lng)
    const valid =
      Number.isFinite(latN) &&
      Number.isFinite(lngN) &&
      latN >= -90 &&
      latN <= 90 &&
      lngN >= -180 &&
      lngN <= 180
    if (!valid) return items
    return items.toSorted((a, b) => {
      const da =
        a.lat !== undefined && a.lng !== undefined
          ? calculateDistanceKm(latN, lngN, a.lat, a.lng)
          : undefined
      const dbDist =
        b.lat !== undefined && b.lng !== undefined
          ? calculateDistanceKm(latN, lngN, b.lat, b.lng)
          : undefined
      if (da === undefined && dbDist === undefined) return 0
      if (da === undefined) return 1
      if (dbDist === undefined) return -1
      return da - dbDist
    })
  }
  if (sort === "rating") {
    return items.toSorted((a, b) => {
      const aHas = a.reviewCount > 0
      const bHas = b.reviewCount > 0
      if (aHas !== bHas) return aHas ? -1 : 1
      if (aHas && a.positiveRatio !== b.positiveRatio) return b.positiveRatio - a.positiveRatio
      return 0
    })
  }
  return items
}

export function paginate<T>(items: T[], cursor: string | null, pageSize: number): Page<T> {
  const parsed = cursor === null ? 0 : Number.parseInt(cursor, 10)
  const offset = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
  const slice = items.slice(offset, offset + pageSize)
  const nextOffset = offset + slice.length
  return { items: slice, next: nextOffset < items.length ? String(nextOffset) : null }
}

export function isPubliclyVisible(place: MockPlace): boolean {
  return place.publishedAt !== null && place.status !== "closed"
}

export interface Bbox {
  minLng: number
  minLat: number
  maxLng: number
  maxLat: number
}

export function matchesBbox(place: MockPlace, bbox?: Bbox): boolean {
  if (!bbox) return true
  if (place.lat === undefined || place.lng === undefined) return false
  return !(
    place.lng < bbox.minLng ||
    place.lng > bbox.maxLng ||
    place.lat < bbox.minLat ||
    place.lat > bbox.maxLat
  )
}

export function matchesKeywords(
  haystack: string,
  includeKeywords: string[],
  excludeKeywords: string[],
  query: string,
): boolean {
  if (
    includeKeywords.length > 0 &&
    !includeKeywords.every((keyword) => haystack.includes(keyword))
  ) {
    return false
  }
  if (excludeKeywords.some((keyword) => haystack.includes(keyword))) return false
  if (!query) return true
  return haystack.includes(query)
}

export function filterMockPlacesCore(
  published: MockPlace[],
  params: {
    categories: PlaceCategory[]
    districts: string[]
    priceMax?: number
    excludedCategories: Set<PlaceCategory>
    excludedDistricts: Set<string>
    includeKeywords: string[]
    excludeKeywords: string[]
    query: string
    bbox?: { minLng: number; minLat: number; maxLng: number; maxLat: number }
  },
): Place[] {
  return published
    .filter((place) => {
      if (!matchesBbox(place, params.bbox)) return false
      if (params.categories.length > 0 && !params.categories.includes(place.category)) {
        return false
      }
      if (params.districts.length > 0 && !params.districts.includes(place.district ?? "")) {
        return false
      }
      if (
        params.priceMax !== undefined &&
        place.priceLevel != null &&
        place.priceLevel > params.priceMax
      )
        return false
      if (params.excludedCategories.has(place.category)) return false
      if (place.district && params.excludedDistricts.has(place.district)) return false
      const haystack = normalizeText(
        [place.name, place.address, place.city, place.district ?? "", ...place.tags].join(" "),
      )
      return matchesKeywords(haystack, params.includeKeywords, params.excludeKeywords, params.query)
    })
    .map(toPlaceDto)
}

export function listPublishedPlaces(params: {
  category?: string
  district?: string
  q?: string
  bbox?: string
  priceMax?: string
  openNow?: string
  excludeCategory?: string
  excludeDistrict?: string
  includeKeyword?: string
  excludeKeyword?: string
}): Place[] {
  const openNowOnly = params.openNow === "true" || params.openNow === "1"
  const published = db.places.filter(
    (place) =>
      isPubliclyVisible(place) && (!openNowOnly || isOpenNow(place.openingHours ?? null) === true),
  )
  const rawQuery = (params.q ?? "").trim()
  const query = normalizeText(rawQuery)
  const categories = (params.category ?? "")
    .split(",")
    .filter((value) => value && value !== "all") as PlaceCategory[]
  const districts = (params.district ?? "").split(",").filter((value) => value && value !== "all")
  const priceMaxRaw = Number(params.priceMax)
  const priceMax =
    params.priceMax && priceMaxRaw >= 1 && priceMaxRaw <= 3 ? (priceMaxRaw as 1 | 2 | 3) : undefined
  const excludedCategories = new Set(
    (params.excludeCategory ?? "").split(",").filter(Boolean) as PlaceCategory[],
  )
  const excludedDistricts = new Set((params.excludeDistrict ?? "").split(",").filter(Boolean))
  const includeKeywords = (params.includeKeyword ?? "")
    .split(",")
    .filter(Boolean)
    .map(normalizeText)
  const excludeKeywords = (params.excludeKeyword ?? "")
    .split(",")
    .filter(Boolean)
    .map(normalizeText)

  const bboxParts = (params.bbox ?? "").split(",").map(Number)
  const bbox =
    bboxParts.length === 4 && bboxParts.every((n) => Number.isFinite(n))
      ? { minLng: bboxParts[0], minLat: bboxParts[1], maxLng: bboxParts[2], maxLat: bboxParts[3] }
      : undefined

  if (rawQuery) {
    const exactMatch = published.some((p) => normalizeText(p.name) === query)
    const parsed = parseNaturalFilterQuery(rawQuery)
    const hasPromoted =
      !exactMatch &&
      ((categories.length === 0 && parsed.categories.length > 0) ||
        (districts.length === 0 && parsed.districts.length > 0) ||
        (priceMax === undefined && parsed.priceMax !== undefined) ||
        parsed.excludeCategories.length > 0 ||
        parsed.excludeDistricts.length > 0 ||
        parsed.excludeKeywords.length > 0)

    if (hasPromoted) {
      const promoted = filterMockPlacesCore(published, {
        categories: categories.length > 0 ? categories : parsed.categories,
        districts: districts.length > 0 ? districts : parsed.districts,
        priceMax: priceMax !== undefined ? priceMax : parsed.priceMax,
        excludedCategories: new Set([...excludedCategories, ...parsed.excludeCategories]),
        excludedDistricts: new Set([...excludedDistricts, ...parsed.excludeDistricts]),
        includeKeywords,
        excludeKeywords: [
          ...new Set([...excludeKeywords, ...parsed.excludeKeywords.map(normalizeText)]),
        ],
        query: normalizeText(parsed.residualQuery),
        bbox,
      })
      if (promoted.length > 0) return promoted
    }
  }

  return filterMockPlacesCore(published, {
    categories,
    districts,
    priceMax,
    excludedCategories,
    excludedDistricts,
    includeKeywords,
    excludeKeywords,
    query,
    bbox,
  })
}

export function suggestPlacesForCaption(caption: string, limit: number): PlaceSuggestion[] {
  if (caption.trim().length < 8) return []
  const candidates = db.places.filter(isPubliclyVisible)
  return rankPlaceSuggestions(caption, candidates, limit).map((item) => ({
    place: toPlaceSummary(item.place),
    reason: item.reason,
  }))
}

export function syncPlaceSuggestions(): void {
  const unpublished = db.places.filter((place) => place.publishedAt === null)

  for (const post of db.posts) {
    if (post.placeId !== null) continue
    if (notifiedPostIds.has(post.id)) continue

    const ranked = rankPlaceSuggestions(post.caption, unpublished, 3)
    if (ranked.length === 0) continue

    db.notifications.unshift({
      id: `notif-suggest-${nextNotificationSeq()}`,
      kind: "place-suggestion",
      postId: post.id,
      postCaption: post.caption,
      postPlaceId: null,
      suggestions: ranked.map((item) => ({
        place: toPlaceSummary(item.place),
        reason: item.reason,
      })),
      createdAt: new Date().toISOString(),
      read: false,
    })
    notifiedPostIds.add(post.id)
  }
}

export function attachPlaceToPost(postId: string, placeId: string): Post | undefined {
  const post = db.posts.find((item) => item.id === postId)
  if (!post) return undefined

  const place = findPlace(placeId)
  if (!place) return undefined

  post.placeId = placeId

  if (place.publishedAt === null) {
    place.publishedAt = new Date().toISOString()
  }

  for (const notification of db.notifications) {
    if (notification.kind === "place-suggestion" && notification.postId === postId) {
      notification.read = true
    }
  }

  return toPostDto(post)
}
