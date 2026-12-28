import { useState } from "react"
import { api } from "@/lib/axios"
import type { Room } from "@rendez/schema"

export function useRoomVoting(code: string, onUpdated?: (room: Room) => void) {
  const [pending, setPending] = useState(false)

  async function addCandidate(placeId: string): Promise<Room> {
    setPending(true)
    try {
      const { data } = await api.post<Room>(`/rooms/${code}/candidates`, { placeId })
      onUpdated?.(data)
      return data
    } finally {
      setPending(false)
    }
  }

  async function quickVote(placeId: string): Promise<Room> {
    setPending(true)
    try {
      const { data } = await api.post<Room>(`/rooms/${code}/quick-vote`, { placeId })
      onUpdated?.(data)
      return data
    } finally {
      setPending(false)
    }
  }

  async function quickPick(options: { placeId?: string; reopen?: boolean }): Promise<Room> {
    setPending(true)
    try {
      const { data } = await api.post<Room>(`/rooms/${code}/quick-pick`, options)
      onUpdated?.(data)
      return data
    } finally {
      setPending(false)
    }
  }

  return {
    pending,
    addCandidate,
    quickVote,
    quickPick,
  }
}
