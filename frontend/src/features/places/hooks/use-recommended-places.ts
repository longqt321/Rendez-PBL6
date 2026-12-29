import { queryOptions, useQuery } from "@tanstack/react-query"
import { getRecommendedPlaces } from "../api/get-recommended-places"

export function recommendedPlacesQueryOptions(limit = 6) {
  return queryOptions({
    queryKey: ["recommended-places", limit],
    queryFn: ({ signal }) => getRecommendedPlaces(limit, signal),
    staleTime: 0,
    retry: 1,
  })
}

export function useRecommendedPlaces(limit = 6) {
  return useQuery(recommendedPlacesQueryOptions(limit))
}
