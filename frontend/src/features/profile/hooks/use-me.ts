import { queryOptions, useQuery } from "@tanstack/react-query"
import { getMe } from "../api/get-me"

export const meQueryKey = ["me"] as const

export function meQueryOptions() {
  return queryOptions({
    queryKey: meQueryKey,
    queryFn: getMe,
    staleTime: 60_000,
    retryOnMount: false,
    refetchOnWindowFocus: false,
  })
}

export function useMe() {
  return useQuery(meQueryOptions())
}
