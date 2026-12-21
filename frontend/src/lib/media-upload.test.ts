import { describe, expect, it, vi } from "vitest"
import { uploadMediaFile, type MediaUploadTicket } from "./media-upload"

function makeTicket(): MediaUploadTicket {
  return {
    uploadUrl: "http://localhost:5173/api/v1/media/upload/posts/u1/a.jpg?expires=1&sig=ok",
    publicUrl: "http://localhost:5173/api/v1/media/files/posts/u1/a.jpg",
    key: "posts/u1/a.jpg",
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    headers: { "Content-Type": "image/jpeg" },
  }
}

describe("uploadMediaFile", () => {
  it("PUT lên kho cục bộ và trả publicUrl", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)

    const ticket = makeTicket()
    const file = new File(["img-bytes"], "photo.jpg", { type: "image/jpeg" })
    const url = await uploadMediaFile(file, ticket)

    expect(url).toBe(ticket.publicUrl)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe(ticket.uploadUrl)
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined
    expect(init?.method).toBe("PUT")

    vi.unstubAllGlobals()
  })

  it("retry sang lần 2 khi lần đầu lỗi 503", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)

    const url = await uploadMediaFile(
      new File(["img"], "a.jpg", { type: "image/jpeg" }),
      makeTicket(),
    )
    expect(url).toBe(makeTicket().publicUrl)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    vi.unstubAllGlobals()
  })

  it("ném lỗi khi kho liên tục trả 503", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Unavailable", { status: 503 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(
      uploadMediaFile(new File(["img"], "b.png", { type: "image/png" }), makeTicket()),
    ).rejects.toThrow()

    vi.unstubAllGlobals()
  })
})
