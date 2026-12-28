import { useCallback, useMemo } from "react"
import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import {
  parseNaturalFilterQuery,
  removeChipFromQuery,
  type ParsedFilterChip,
  type ParsedNaturalQuery,
} from "@rendez/schema"
import { formatCoordinate } from "@/lib/format"
import type { DiscoverSort } from "../api/get-places"
import { PLACE_CATEGORIES } from "../lib/category-meta"
import type { PlaceCategory } from "../types/place"

export type PriceMaxFilter = 1 | 2 | 3 | "all"

const DISCOVER_SORTS = ["newest", "rating", "distance"] as const satisfies readonly DiscoverSort[]

const PRICE_LEVELS = ["1", "2", "3"] as const

const discoverSearchParsers = {
  category: parseAsStringLiteral(PLACE_CATEGORIES),
  district: parseAsString.withDefault("all"),
  q: parseAsString.withDefault(""),
  sort: parseAsStringLiteral(DISCOVER_SORTS).withDefault("newest"),
  priceMax: parseAsStringLiteral(PRICE_LEVELS),
  openNow: parseAsBoolean.withDefault(false),
  lat: parseAsString,
  lng: parseAsString,
}

export interface DiscoverFiltersState {
  category: PlaceCategory | "all"
  district: string
  query: string
  commitQueryNow: (value?: string) => void
  parsedQuery: ParsedNaturalQuery
  removeParsedChip: (chip: ParsedFilterChip) => void
  priceMax: PriceMaxFilter
  setPriceMax: (value: PriceMaxFilter) => void
  openNow: boolean
  setOpenNow: (value: boolean) => void
  sort: DiscoverSort
  setSort: (value: DiscoverSort) => void
  setCoords: (coords: { lat: number; lng: number } | null) => void
  isNearbyActive: boolean
  setCategory: (value: PlaceCategory | "all") => void
  setDistrict: (value: string) => void
  setIsNearbyActive: (value: boolean) => void
  resetAll: () => void
  activeFilterCount: number
  toolbarFilterCount: number
}

export function useDiscoverFilters(): DiscoverFiltersState {
  const [urlState, setUrlState] = useQueryStates(discoverSearchParsers, {
    history: "replace",
    shallow: false,
  })

  const category: PlaceCategory | "all" = urlState.category ?? "all"
  const district = urlState.district || "all"
  const query = urlState.q
  const sort: DiscoverSort = urlState.sort
  const priceMax: PriceMaxFilter = urlState.priceMax
    ? (Number(urlState.priceMax) as 1 | 2 | 3)
    : "all"
  const openNow = urlState.openNow
  const isNearbyActive = sort === "distance"

  const commitQueryNow = useCallback(
    (nextValue?: string) => {
      const value = (nextValue ?? query).trim()
      void setUrlState({ q: value || null })
    },
    [query, setUrlState],
  )

  const parsedQuery = useMemo(() => parseNaturalFilterQuery(query), [query])

  const removeParsedChip = useCallback(
    (chip: ParsedFilterChip) => {
      const nextQuery = removeChipFromQuery(query, chip)
      void setUrlState({
        q: nextQuery || null,
        ...(chip.field === "nearMe" ? { sort: null, lat: null, lng: null } : {}),
      })
    },
    [query, setUrlState],
  )

  const setSort = useCallback(
    (value: DiscoverSort) => {
      void setUrlState({ sort: value === "newest" ? null : value })
    },
    [setUrlState],
  )

  const setCoords = useCallback(
    (coords: { lat: number; lng: number } | null) => {
      const lat = coords ? formatCoordinate(coords.lat) : null
      const lng = coords ? formatCoordinate(coords.lng) : null
      if ((urlState.lat ?? null) === lat && (urlState.lng ?? null) === lng) return
      void setUrlState({ lat, lng })
    },
    [setUrlState, urlState.lat, urlState.lng],
  )

  const activeFilterCount = useMemo(
    () =>
      (category === "all" ? 0 : 1) +
      (district === "all" ? 0 : 1) +
      (query.trim() ? 1 : 0) +
      (priceMax === "all" ? 0 : 1) +
      (openNow ? 1 : 0) +
      (isNearbyActive ? 1 : 0),
    [category, district, query, priceMax, openNow, isNearbyActive],
  )

  const toolbarFilterCount = useMemo(
    () =>
      (category === "all" ? 0 : 1) +
      (district === "all" ? 0 : 1) +
      (priceMax === "all" ? 0 : 1) +
      (openNow ? 1 : 0) +
      (sort === "rating" ? 1 : 0) +
      (isNearbyActive ? 1 : 0),
    [category, district, priceMax, openNow, sort, isNearbyActive],
  )

  return {
    category,
    district,
    query,
    commitQueryNow,
    parsedQuery,
    removeParsedChip,
    priceMax,
    setPriceMax: (value) =>
      void setUrlState({ priceMax: value === "all" ? null : (String(value) as "1" | "2" | "3") }),
    openNow,
    setOpenNow: (value) => void setUrlState({ openNow: value ? true : null }),
    sort,
    setSort,
    setCoords,
    isNearbyActive,
    setCategory: (value) => void setUrlState({ category: value === "all" ? null : value }),
    setDistrict: (value) => void setUrlState({ district: value === "all" ? null : value }),
    setIsNearbyActive: (value) => setSort(value ? "distance" : "newest"),
    resetAll: () => {
      void setUrlState({
        category: null,
        district: null,
        q: null,
        priceMax: null,
        openNow: null,
        sort: null,
        lat: null,
        lng: null,
      })
    },
    activeFilterCount,
    toolbarFilterCount,
  }
}
