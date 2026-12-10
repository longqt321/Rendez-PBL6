import { useQuery } from "@tanstack/react-query"
import type { Place } from "@/features/places/types/place"
import { api } from "@/lib/axios"

export interface RoomMeetingPoint {
  lat: number
  lng: number
}

export interface RoomRecommendedItem {
  place: Place
  candidateId: string | null
  isPinned: boolean
  voteCount: number
  votedByMe: boolean
  matchCount: number
  totalPrefMembers: number
  excludedCount: number
  avgDistanceKm: number | null
  maxDistanceKm: number | null
  score: number
  reasons: string[]
}

export interface RoomRecommendationsResponse {
  meetingPoint: RoomMeetingPoint | null
  items: RoomRecommendedItem[]
}

export function useRoomRecommendations(code: string, syncKey: string | undefined) {
  return useQuery({
    queryKey: ["room-recommendations", code, syncKey ?? ""],
    queryFn: async ({ signal }) => {
      const { data } = await api.get<RoomRecommendationsResponse>(
        `/rooms/${code}/recommendations`,
        { signal },
      )
      return data
    },
    enabled: Boolean(code) && syncKey !== undefined,
    staleTime: 10_000,
  })
}
