import { useEffect, useMemo } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { parseNaturalFilterQuery } from "@rendez/schema"
import { toast } from "sonner"
import { useUserLocation, type ResolvedLocationSource } from "@/hooks/use-user-location"
import { useRooms } from "@/features/rooms/hooks/use-rooms"
import type { RoomFilterChip } from "@/features/rooms/lib/room"
import type { Room } from "@/features/rooms/types/room"
import { calculateDistanceKm } from "../lib/danang-districts"
import type { Place } from "../types/place"
import type { PageMeta } from "@/types/api"
import { useDiscoverPlaces } from "./use-discover-places"
import type { DiscoverFilters } from "../api/get-places"
import { useDiscoverFilters, type DiscoverFiltersState } from "./use-discover-filters"

export interface DiscoverView {
  filters: DiscoverFiltersState

  room: Room | undefined

  removeRoomChip: (chip: RoomFilterChip) => void
  resetRoomFilter: () => void
  coordinates: { lat: number; lng: number } | null
  locationSource: ResolvedLocationSource | null
  selectedSourceKey: string | null
  selectLocationSource: (key: string | null) => void
  isLocating: boolean
  locationError: string | null
  locationGate: React.ReactNode

  clearLocation: () => void
  requestLocation: () => void
  isPending: boolean
  isUpdating: boolean
  isError: boolean
  refetch: () => void
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => void

  placesWithDistance: { place: Place; distanceKm?: number }[]
  sortedPlaces: Place[]

  meta: PageMeta | undefined

  serverFilters: DiscoverFilters
}

export function useDiscoverView(options?: { fetchList?: boolean }): DiscoverView {
  const fetchList = options?.fetchList ?? true
  const queryClient = useQueryClient()
  const filters = useDiscoverFilters()
  const { activeCode, getRoom, ensureRoom, updateRoomFilter } = useRooms()
  const room = activeCode ? getRoom(activeCode) : undefined
  useEffect(() => {
    if (activeCode) ensureRoom(activeCode)
  }, [activeCode, ensureRoom])
  const {
    coordinates,
    locationSource,
    selectedSourceKey,
    selectLocationSource,
    isLocating,
    locationError,
    requestLocation,
    clearLocation,
    locationGate,
  } = useUserLocation()

  const { setSort, isNearbyActive } = filters
  const committedNearMe = useMemo(
    () => parseNaturalFilterQuery(filters.query).nearMe,
    [filters.query],
  )
  const roomFilter = useMemo(() => {
    if (!room) return undefined
    const { filter } = room
    return {
      categories: filter.categories,
      excludedCategories: filter.excludedCategories,
      districts: filter.districts,
      excludedDistricts: filter.excludedDistricts,
      includeKeywords: filter.includeKeywords,
      excludeKeywords: filter.excludeKeywords,
      priceMax: filter.priceMax,
    }
  }, [room])

  const serverFilters = useMemo(
    () => ({
      category: filters.category,
      district: filters.district,
      query: filters.query,
      priceMax: filters.priceMax === "all" ? undefined : filters.priceMax,
      openNow: filters.openNow || undefined,
      sort: filters.sort,
      room: roomFilter,
      roomCode: room?.code,
      coords:
        (filters.sort === "distance" || committedNearMe) && coordinates
          ? {
              lat: Math.round(coordinates.lat * 1000) / 1000,
              lng: Math.round(coordinates.lng * 1000) / 1000,
            }
          : undefined,
    }),
    [
      filters.category,
      filters.district,
      filters.query,
      filters.priceMax,
      filters.openNow,
      filters.sort,
      roomFilter,
      room?.code,
      committedNearMe,
      coordinates,
    ],
  )

  useEffect(() => {
    if (!committedNearMe) return
    requestLocation()
    const parsed = parseNaturalFilterQuery(filters.query)
    if (!parsed.residualQuery && !isNearbyActive) {
      setSort("distance")
    }
  }, [committedNearMe, filters.query, isNearbyActive, setSort, requestLocation])

  const { setCoords } = filters
  useEffect(() => {
    if (filters.sort !== "distance") {
      setCoords(null)
      return
    }
    if (coordinates) setCoords(coordinates)
  }, [filters.sort, coordinates, setCoords])

  const query = useDiscoverPlaces(serverFilters, { enabled: fetchList })

  const rawPlaces = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  )

  const placesWithDistance = useMemo(
    () =>
      rawPlaces.map((place) => ({
        place,
        distanceKm:
          coordinates && place.lat !== undefined && place.lng !== undefined
            ? calculateDistanceKm(coordinates.lat, coordinates.lng, place.lat, place.lng)
            : undefined,
      })),
    [rawPlaces, coordinates],
  )

  const sortedPlaces = useMemo(
    () => placesWithDistance.map((item) => item.place),
    [placesWithDistance],
  )

  const invalidatePlaceQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ["places"] })
  }

  return {
    serverFilters,
    filters,
    room,
    removeRoomChip: (chip) => {
      if (room) {
        void updateRoomFilter(room.code, {
          action: "remove",
          kind: chip.kind,
          field: chip.field,
          value: chip.value,
        })
          .then(invalidatePlaceQueries)
          .catch((error: unknown) => {
            toast.error(error instanceof Error ? error.message : "Không gỡ được điều kiện")
          })
      }
    },
    resetRoomFilter: () => {
      if (room) {
        void updateRoomFilter(room.code, { action: "reset" })
          .then(invalidatePlaceQueries)
          .catch((error: unknown) => {
            toast.error(error instanceof Error ? error.message : "Không đặt lại được bộ lọc")
          })
      }
    },
    clearLocation,
    requestLocation,
    coordinates,
    locationSource,
    selectedSourceKey,
    selectLocationSource,
    isLocating,
    locationError,
    locationGate,
    isPending: fetchList ? query.isPending : false,
    isUpdating: fetchList ? query.isFetching && query.isPlaceholderData : false,
    isError: fetchList ? query.isError : false,
    refetch: () => void query.refetch(),
    hasNextPage: query.hasNextPage ?? false,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: () => void query.fetchNextPage(),
    placesWithDistance,
    sortedPlaces,
    meta: query.data?.pages[0]?.meta,
  }
}
