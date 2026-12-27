import { toApiCategory } from "../enums"
import type { PlaceSort } from "../cursor"
import type {
  PlaceCategory,
  PlaceExplain,
  RecommendedDishCount,
  ReviewTierSummary,
} from "@rendez/schema"

export interface PlaceFilters {
  q?: string
  categories: PlaceCategory[]
  categoriesMatchNothing: boolean
  districts: string[]
  priceMax?: number
  priceMin?: number
  softPriceMax?: number
  softPriceMin?: number
  excludeCategories: PlaceCategory[]
  excludeDistricts: string[]
  includeKeywords: string[]
  excludeKeywords: string[]
  bbox?: { minLng: number; minLat: number; maxLng: number; maxLat: number }
  sort: PlaceSort
  lat?: number
  lng?: number
  tags?: string[]
  softTags?: string[]
  openNow?: boolean
  alwaysOpen?: boolean
  openLate?: boolean
  landmarkQuery?: string
}

export interface PlaceRow {
  id: string
  name: string
  address: string
  city: string
  district: string | null
  category: string
  tags: string[]
  price_level: number | null
  lat: number | null
  lng: number | null
  status: string
  description: string | null
  opening_hours: string | null
  phone?: string | null
  published_at: Date | null
  positive_ratio: number
  rating_avg?: number | null
  must_try_count?: number
  review_count: number
  image_url: string | null
  image_height: number | null
  created_at: Date
  distance_km?: number | null
}

export function toPlaceDto(row: PlaceRow) {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    city: row.city,
    ...(row.district ? { district: row.district } : {}),
    category: toApiCategory(row.category),
    tags: row.tags,
    positiveRatio: Number(row.positive_ratio),
    ratingAvg: row.rating_avg == null ? null : Number(row.rating_avg),
    ratingCount: Number(row.review_count),
    mustTryCount: Number(row.must_try_count ?? 0),
    reviewCount: Number(row.review_count),
    priceLevel: row.price_level,
    ...(row.image_url ? { imageUrl: row.image_url } : {}),
    imageHeight: row.image_height ?? 320,
    ...(row.lat !== null ? { lat: row.lat } : {}),
    ...(row.lng !== null ? { lng: row.lng } : {}),
    status: row.status,
    ...(row.description ? { description: row.description } : {}),
    ...(row.opening_hours ? { openingHours: row.opening_hours } : {}),
    ...(row.phone ? { phone: row.phone } : {}),
    publishedAt: row.published_at ? row.published_at.toISOString() : null,
    tierSummary: undefined as ReviewTierSummary | undefined,
    topRecommendedDishes: undefined as RecommendedDishCount[] | undefined,
    explain: undefined as PlaceExplain | undefined,
  }
}

export type PlaceDto = ReturnType<typeof toPlaceDto>
