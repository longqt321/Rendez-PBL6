import { queryOptions, useQuery } from "@tanstack/react-query"
import { getProfile } from "../api/get-profile"

export function profileQueryKey(handle: string) {
  return ["users", handle] as const
}

export function profileQueryOptions(handle: string) {
  return queryOptions({
    queryKey: profileQueryKey(handle),
    queryFn: () => getProfile(handle),
  })
}

export function useProfile(handle: string) {
  return useQuery(profileQueryOptions(handle))
}
