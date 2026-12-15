import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  deleteSyncedLocation,
  getLandmarks,
  getSyncedLocation,
  upsertSyncedLocation,
} from "./location-api"

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}))

vi.mock("@/lib/axios", () => ({ api: mockApi }))

describe("location api", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("fetches landmarks and synced location", async () => {
    mockApi.get.mockResolvedValueOnce({ data: { items: [{ id: "lm-1" }] } })
    expect(await getLandmarks()).toEqual([{ id: "lm-1" }])
    expect(mockApi.get).toHaveBeenCalledWith("/landmarks")

    mockApi.get.mockResolvedValueOnce({ data: { location: null } })
    expect(await getSyncedLocation()).toBeNull()
    expect(mockApi.get).toHaveBeenCalledWith("/me/location")
  })

  it("upserts and deletes synced location", async () => {
    const payload = { lat: 16.0678, lng: 108.2208, accuracy: 25 }
    mockApi.put.mockResolvedValueOnce({ data: { location: payload } })
    expect(await upsertSyncedLocation(payload)).toEqual(payload)
    expect(mockApi.put).toHaveBeenCalledWith("/me/location", payload)

    mockApi.delete.mockResolvedValueOnce({})
    await deleteSyncedLocation()
    expect(mockApi.delete).toHaveBeenCalledWith("/me/location")
  })
})
