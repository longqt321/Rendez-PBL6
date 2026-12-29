import { infiniteQueryOptions, keepPreviousData, useInfiniteQuery } from "@tanstack/react-query"
import { formatCoordinate } from "@/lib/format"
import { getPlaces, type DiscoverFilters } from "../api/get-places"

const roundCoord = (value: number | undefined): string | null =>
  value === undefined ? null : formatCoordinate(value)

export function discoverQueryKey(filters: DiscoverFilters) {
  return [
    "places",
    filters.category,
    filters.district ?? "all",
    filters.query,
    filters.priceMax ?? "all",
    filters.openNow ? "open" : "any",
    filters.sort ?? "newest",
    roundCoord(filters.coords?.lat),
    roundCoord(filters.coords?.lng),
    filters.roomCode ?? "",
    filters.room,
  ] as const
}

export function discoverPlacesQueryOptions(
  filters: DiscoverFilters,
  options?: { enabled?: boolean },
) {
  return infiniteQueryOptions({
    queryKey: discoverQueryKey(filters),
    queryFn: ({ pageParam, signal }) => getPlaces(filters, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next,
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  })
}

export function useDiscoverPlaces(filters: DiscoverFilters, options?: { enabled?: boolean }) {
  return useInfiniteQuery(discoverPlacesQueryOptions(filters, options))
}
