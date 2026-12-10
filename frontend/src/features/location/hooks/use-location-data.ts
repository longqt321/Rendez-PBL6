import { useQuery } from "@tanstack/react-query"
import { getLandmarks, getSyncedLocation } from "../api/location-api"

export const LOCATION_QUERY_KEYS = {
  landmarks: ["landmarks"] as const,
  syncedLocation: ["me", "synced-location"] as const,
}

export function useLandmarks() {
  return useQuery({
    queryKey: LOCATION_QUERY_KEYS.landmarks,
    queryFn: getLandmarks,
    staleTime: 10 * 60 * 1000,
  })
}

export function useSyncedLocation(enabled: boolean) {
  return useQuery({
    queryKey: LOCATION_QUERY_KEYS.syncedLocation,
    queryFn: getSyncedLocation,
    enabled,
    staleTime: 10 * 1000,
    refetchInterval: enabled ? 15 * 1000 : false,
    refetchOnWindowFocus: "always",
  })
}
