import { parseNaturalFilterQuery, type ParsedNaturalQuery } from "@rendez/schema"
import type { PlaceFilters } from "./types"

export interface QueryPromotionResult {
  parsed: ParsedNaturalQuery | null
  promotedFilters: PlaceFilters
  /** True khi toàn bộ câu truy vấn phân rã gọn về điều kiện SQL cứng (loại hình, quận, mức giá, loại trừ) và không còn từ khoá/tag/24-7 dư. */
  isPureSqlFastPath: boolean
  hasPromotedConstraints: boolean
}

export function promotePlaceFilters(filters: PlaceFilters): QueryPromotionResult {
  const rawQ = filters.q?.trim()
  if (!rawQ) {
    return {
      parsed: null,
      promotedFilters: filters,
      isPureSqlFastPath: false,
      hasPromotedConstraints: false,
    }
  }

  const parsed = parseNaturalFilterQuery(rawQ)
  const categories = filters.categories.length > 0 ? filters.categories : parsed.categories
  const districts = filters.districts.length > 0 ? filters.districts : parsed.districts
  // Explicit UI priceMax stays a hard filter; NL-inferred priceMax/priceMin become soft boosts
  // so 83.3% places with price_level IS NULL are not silently dropped.
  const priceMax = filters.priceMax
  const softPriceMax = filters.priceMax === undefined ? parsed.priceMax : undefined
  const softPriceMin = filters.priceMin === undefined ? parsed.priceMin : undefined
  const excludeCategories = [
    ...new Set([...filters.excludeCategories, ...parsed.excludeCategories]),
  ]
  const excludeDistricts = [...new Set([...filters.excludeDistricts, ...parsed.excludeDistricts])]
  const excludeKeywords = [...new Set([...filters.excludeKeywords, ...parsed.excludeKeywords])]
  // NL-inferred tags become soft preferences instead of hard AND filters.
  const softTags = [...new Set([...(filters.softTags ?? []), ...parsed.tags])]
  const alwaysOpen = Boolean(filters.alwaysOpen || parsed.alwaysOpen)
  const openLate = Boolean(filters.openLate || parsed.openLate)
  const landmarkQuery = filters.landmarkQuery || parsed.landmarkQuery

  const hasHardConstraints =
    (filters.categories.length === 0 && parsed.categories.length > 0) ||
    (filters.districts.length === 0 && parsed.districts.length > 0) ||
    parsed.excludeCategories.length > 0 ||
    parsed.excludeDistricts.length > 0 ||
    parsed.excludeKeywords.length > 0

  const hasPromotedConstraints =
    hasHardConstraints ||
    softPriceMax !== undefined ||
    softPriceMin !== undefined ||
    softTags.length > 0 ||
    alwaysOpen ||
    openLate ||
    Boolean(landmarkQuery)

  // Only take the pure SQL fast-path when there is no residual query AND no soft/temporal/landmark cues.
  const isPureSqlFastPath =
    parsed.residualQuery.length === 0 &&
    hasHardConstraints &&
    softTags.length === 0 &&
    softPriceMax === undefined &&
    softPriceMin === undefined &&
    !alwaysOpen &&
    !openLate &&
    !landmarkQuery

  const promotedFilters: PlaceFilters = {
    ...filters,
    categories,
    districts,
    ...(priceMax !== undefined ? { priceMax } : {}),
    ...(softPriceMax !== undefined ? { softPriceMax } : {}),
    ...(softPriceMin !== undefined ? { softPriceMin } : {}),
    excludeCategories,
    excludeDistricts,
    excludeKeywords,
    ...(softTags.length > 0 ? { softTags } : {}),
    ...(alwaysOpen ? { alwaysOpen: true } : {}),
    ...(openLate ? { openLate: true } : {}),
    ...(landmarkQuery ? { landmarkQuery } : {}),
    q: parsed.residualQuery.length > 0 ? parsed.residualQuery : undefined,
  }

  return {
    parsed,
    promotedFilters,
    isPureSqlFastPath,
    hasPromotedConstraints,
  }
}
