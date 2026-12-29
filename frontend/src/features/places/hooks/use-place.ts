import { queryOptions, useQuery } from "@tanstack/react-query"
import { fetchPlaceDetail } from "../api/get-place-detail"

export function placeQueryKey(id: string) {
  return ["places", id] as const
}

export function placeQueryOptions(id: string, options?: { enabled?: boolean }) {
  return queryOptions({
    queryKey: placeQueryKey(id),
    queryFn: ({ signal }) => fetchPlaceDetail(id, signal),
    enabled: Boolean(id) && (options?.enabled ?? true),
  })
}

export function usePlace(id: string, options?: { enabled?: boolean }) {
  return useQuery(placeQueryOptions(id, options))
}
