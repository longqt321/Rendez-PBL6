import { describe, expect, it } from "vitest"
import { api } from "@/lib/axios"
import type { Room } from "@/features/rooms/types/room"
import { renderWithQuery, waitForQuery } from "@/test/query-test-utils"
import { useRoomRecommendations } from "./use-room-recommendations"

describe("useRoomRecommendations (mock GCE)", () => {
  it("trả về groupInsight và các field GCE cho từng item", async () => {
    const { data: room } = await api.post<Room>("/rooms", { name: "Nhóm GCE" })
    const { result } = renderWithQuery(() => useRoomRecommendations(room.code, "sync-1"))

    await waitForQuery(() => expect(result.current.isSuccess).toBe(true))
    const data = result.current.data
    const insight = data?.groupInsight
    expect(insight).toBeTruthy()
    if (!insight) throw new Error("missing groupInsight")
    expect(typeof insight.consensus).toBe("number")
    expect(insight.strategy).toMatch(/^(aligned|balanced|conflict)$/u)
    expect(typeof insight.memberCount).toBe("number")
    expect(typeof insight.signalCount).toBe("number")
    expect(typeof insight.summary).toBe("string")

    expect(data?.items.length).toBeGreaterThan(0)
    const item = data?.items[0]
    if (!item) throw new Error("missing item")
    expect(typeof item.groupScore).toBe("number")
    expect(typeof item.consensus).toBe("number")
    expect(typeof item.minSatisfaction).toBe("number")
    expect(Array.isArray(item.satisfactionByMember)).toBe(true)
  })
})
