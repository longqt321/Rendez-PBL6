import { api } from "@/lib/axios"
import type { Page } from "@/types/api"
import type { Place, PlaceCategory } from "../types/place"

export type DiscoverSort = "newest" | "rating" | "distance"

export interface DiscoverFilters {
  category: PlaceCategory | "all"

  district?: string
  query: string

  priceMax?: 1 | 2 | 3

  openNow?: boolean

  sort?: DiscoverSort

  coords?: { lat: number; lng: number }

  roomCode?: string

  room?: {
    categories: PlaceCategory[]
    excludedCategories: PlaceCategory[]
    districts: string[]
    excludedDistricts: string[]
    includeKeywords: string[]
    excludeKeywords: string[]
    priceMax?: 1 | 2 | 3
  }
}

const joinList = (values: string[]): string | undefined =>
  values.length > 0 ? values.join(",") : undefined

function resolveCategory(room: DiscoverFilters["room"], category: DiscoverFilters["category"]) {
  if (room) return joinList(room.categories)
  return category === "all" ? undefined : category
}

function resolveDistrict(room: DiscoverFilters["room"], district?: string) {
  if (room) return joinList(room.districts)
  return !district || district === "all" ? undefined : district
}

export function placesQueryParams(filters: DiscoverFilters) {
  const room = filters.room
  return {
    category: resolveCategory(room, filters.category),
    district: resolveDistrict(room, filters.district),
    q: room ? undefined : filters.query.trim() || undefined,

    priceMax: room?.priceMax ?? filters.priceMax,
    openNow: filters.openNow ? "true" : undefined,

    sort: filters.sort && filters.sort !== "newest" ? filters.sort : undefined,
    lat: filters.sort === "distance" ? filters.coords?.lat : undefined,
    lng: filters.sort === "distance" ? filters.coords?.lng : undefined,
    excludeCategory: joinList(room?.excludedCategories ?? []),
    excludeDistrict: joinList(room?.excludedDistricts ?? []),
    includeKeyword: joinList(room?.includeKeywords ?? []),
    excludeKeyword: joinList(room?.excludeKeywords ?? []),
  }
}

export async function getPlaces(
  filters: DiscoverFilters,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<Place>> {
  const { data } = await api.get<Page<Place>>("/places", {
    params: {
      cursor: cursor ?? undefined,
      ...placesQueryParams(filters),
    },
    signal,
  })
  return data
}
