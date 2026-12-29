import { queryOptions, useQuery } from "@tanstack/react-query"
import type { Place } from "@/features/places/types/place"
import { api } from "@/lib/axios"

export interface RoomMeetingPoint {
  lat: number
  lng: number
}

export interface RoomMemberSatisfaction {
  memberId: string
  displayName: string
  score: number
  matchesCriteria: boolean
}

export type RoomGroupStrategy = "aligned" | "balanced" | "conflict"

export interface RoomGroupInsight {
  consensus: number
  strategy: RoomGroupStrategy
  memberCount: number
  signalCount: number
  summary: string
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
  groupScore: number
  consensus: number
  minSatisfaction: number
  satisfactionByMember: RoomMemberSatisfaction[]
}

export interface RoomRecommendationsResponse {
  meetingPoint: RoomMeetingPoint | null
  items: RoomRecommendedItem[]
  groupInsight: RoomGroupInsight | null
}

export function roomRecommendationsQueryOptions(code: string, syncKey: string | undefined) {
  return queryOptions({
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

export function useRoomRecommendations(code: string, syncKey: string | undefined) {
  return useQuery(roomRecommendationsQueryOptions(code, syncKey))
}
