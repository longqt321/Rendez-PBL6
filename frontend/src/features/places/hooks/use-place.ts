import { useQuery } from "@tanstack/react-query"
import { fetchPlaceDetail } from "../api/get-place-detail"

export function placeQueryKey(id: string) {
  return ["places", id] as const
}

export function usePlace(id: string) {
  return useQuery({
    queryKey: placeQueryKey(id),
    queryFn: ({ signal }) => fetchPlaceDetail(id, signal),
  })
}
