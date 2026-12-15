import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  createCollection,
  deleteCollection,
  getCollection,
  getCollections,
  getLikedCollections,
  likeCollection,
  reorderCollectionPlaces,
  setCollectionPlace,
  unlikeCollection,
  updateCollection,
  updateCollectionPlaceNote,
} from "./collections"

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))

vi.mock("@/lib/axios", () => ({ api: mockApi }))

describe("collections api", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("unwraps items from getCollections and getLikedCollections", async () => {
    mockApi.get.mockResolvedValueOnce({ data: { items: [{ id: "c1" }], next: null } })
    const list = await getCollections({ placeId: "p1" })
    expect(mockApi.get).toHaveBeenCalledWith("/collections", { params: { placeId: "p1" } })
    expect(list).toEqual([{ id: "c1" }])

    mockApi.get.mockResolvedValueOnce({ data: { items: [{ id: "c2" }] } })
    const liked = await getLikedCollections()
    expect(mockApi.get).toHaveBeenCalledWith("/collections/liked")
    expect(liked).toEqual([{ id: "c2" }])
  })

  it("sends idempotency header when creating collection", async () => {
    mockApi.post.mockResolvedValueOnce({ data: { id: "c1", name: "Quán quen" } })
    const created = await createCollection({ name: "Quán quen", isPrivate: true })
    expect(created).toEqual({ id: "c1", name: "Quán quen" })
    const firstCall = mockApi.post.mock.calls[0] as
      [string, unknown, { headers?: Record<string, string> }?] | undefined
    expect(firstCall?.[1]).toEqual({ name: "Quán quen", isPrivate: true })
    expect(firstCall?.[2]?.headers).toHaveProperty("Idempotency-Key")
  })

  it("calls CRUD, like, reorder and place-note endpoints with expected payloads", async () => {
    mockApi.get.mockResolvedValueOnce({ data: { id: "c1" } })
    await getCollection("c1")
    expect(mockApi.get).toHaveBeenCalledWith("/collections/c1")

    mockApi.patch.mockResolvedValueOnce({ data: { id: "c1" } })
    await updateCollection("c1", { name: "Mới" })
    expect(mockApi.patch).toHaveBeenCalledWith("/collections/c1", { name: "Mới" })

    mockApi.patch.mockResolvedValueOnce({ data: { id: "c1" } })
    await setCollectionPlace("c1", "p1", true)
    expect(mockApi.patch).toHaveBeenCalledWith("/collections/c1/places", {
      placeId: "p1",
      member: true,
    })

    mockApi.patch.mockResolvedValueOnce({ data: { id: "c1" } })
    await reorderCollectionPlaces("c1", ["p2", "p1"])
    expect(mockApi.patch).toHaveBeenCalledWith("/collections/c1/reorder", {
      placeIds: ["p2", "p1"],
    })

    mockApi.patch.mockResolvedValueOnce({ data: { ok: true, note: "Ngon" } })
    await updateCollectionPlaceNote("c1", "p1", "Ngon")
    expect(mockApi.patch).toHaveBeenCalledWith("/collections/c1/places/p1", { note: "Ngon" })

    mockApi.post.mockResolvedValueOnce({ data: { id: "c1" } })
    await likeCollection("c1")
    expect(mockApi.post).toHaveBeenCalledWith("/collections/c1/like")

    mockApi.delete.mockResolvedValueOnce({ data: { id: "c1" } })
    await unlikeCollection("c1")
    expect(mockApi.delete).toHaveBeenCalledWith("/collections/c1/like")

    mockApi.delete.mockResolvedValueOnce({})
    await deleteCollection("c1")
    expect(mockApi.delete).toHaveBeenCalledWith("/collections/c1")
  })
})
