import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser } from "./helpers/auth"

let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma

const APP_ORIGIN = "http://localhost:5173"
const suffix = Math.random().toString(36).slice(2, 8)

beforeAll(async () => {
  const url = await startTestDb()
  process.env.DATABASE_URL = url
  process.env.LOG_LEVEL = "error"
  process.env.NODE_ENV = "test"

  const { createApp } = await import("../src/app")
  prisma = (await import("../src/lib/prisma")).prisma
  app = createApp()
}, 180_000)

afterAll(async () => {
  await prisma?.$disconnect()
  await stopTestDb()
}, 60_000)

function call(path: string, init: RequestInit & { cookie?: string } = {}) {
  const headers = new Headers(init.headers)
  if (init.body) headers.set("Content-Type", "application/json")
  if (init.cookie) headers.set("Cookie", init.cookie)
  return app.request(path, { ...init, headers })
}

describe("POST /media (kho cục bộ)", () => {
  test("trả URL upload nội bộ có chữ ký + publicUrl, key do server sinh", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người Ảnh",
        email: `media_ok_${suffix}@rendez.test`,
        handle: `media_ok_${suffix}`,
      })
    ).cookie
    expect(cookie).not.toBe("")

    const res = await call("/api/v1/media", {
      method: "POST",
      cookie,
      body: JSON.stringify({ folder: "posts", contentType: "image/jpeg" }),
    })
    expect(res.status).toBe(201)

    const body = (await res.json()) as {
      uploadUrl: string
      publicUrl: string
      key: string
      expiresAt: string
      headers: Record<string, string>
    }
    const url = new URL(body.uploadUrl)
    expect(url.origin).toBe(APP_ORIGIN)
    expect(url.pathname.startsWith("/api/v1/media/upload/posts/")).toBe(true)
    expect(url.pathname.endsWith(".jpg")).toBe(true)
    expect(url.searchParams.get("expires")).toBeTruthy()
    expect(url.searchParams.get("contentType")).toBe("image/jpeg")
    expect(url.searchParams.get("sig")).toBeTruthy()
    expect(url.searchParams.has("X-Amz-Signature")).toBe(false)

    expect(body.headers["Content-Type"]).toBe("image/jpeg")
    expect(body.key.startsWith("posts/")).toBe(true)
    expect(body.publicUrl).toBe(`${APP_ORIGIN}/api/v1/media/files/${body.key}`)
    expect(body).not.toHaveProperty("fallbackUploadUrl")
    expect(Number(new Date(body.expiresAt)) - Date.now()).toBeGreaterThan(500_000)
  })

  test("contentType không phải ảnh (SVG) trả 400", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người SVG",
        email: `media_svg_${suffix}@rendez.test`,
        handle: `media_svg_${suffix}`,
      })
    ).cookie

    const res = await call("/api/v1/media", {
      method: "POST",
      cookie,
      body: JSON.stringify({ folder: "posts", contentType: "image/svg+xml" }),
    })
    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain("ảnh")
  })

  test("folder avatars/covers tải lên đúng thư mục hồ sơ", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người Hồ Sơ",
        email: `media_profile_${suffix}@rendez.test`,
        handle: `media_profile_${suffix}`,
      })
    ).cookie

    for (const folder of ["avatars", "covers"] as const) {
      const res = await call("/api/v1/media", {
        method: "POST",
        cookie,
        body: JSON.stringify({ folder, contentType: "image/webp" }),
      })
      expect(res.status).toBe(201)
      const body = (await res.json()) as { uploadUrl: string; publicUrl: string; key: string }
      expect(new URL(body.uploadUrl).pathname).toContain(`/api/v1/media/upload/${folder}/`)
      expect(body.key.startsWith(`${folder}/`)).toBe(true)
      expect(body.publicUrl).toBe(`${APP_ORIGIN}/api/v1/media/files/${body.key}`)
    }
  })

  test("folder lạ trả 400", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người Thư Mục",
        email: `media_dir_${suffix}@rendez.test`,
        handle: `media_dir_${suffix}`,
      })
    ).cookie

    const res = await call("/api/v1/media", {
      method: "POST",
      cookie,
      body: JSON.stringify({ folder: "hacker", contentType: "image/jpeg" }),
    })
    expect(res.status).toBe(400)
  })

  test("file size vượt quá giới hạn 5MB trả 400", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người Quá Khổ",
        email: `media_size_${suffix}@rendez.test`,
        handle: `media_size_${suffix}`,
      })
    ).cookie

    const res = await call("/api/v1/media", {
      method: "POST",
      cookie,
      body: JSON.stringify({
        folder: "posts",
        contentType: "image/jpeg",
        contentLength: 5 * 1024 * 1024 + 1,
      }),
    })
    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain("5MB")
  })

  test("file hợp lệ kèm contentLength sinh signed headers gồm content-length", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người Chuẩn Size",
        email: `media_len_${suffix}@rendez.test`,
        handle: `media_len_${suffix}`,
      })
    ).cookie

    const res = await call("/api/v1/media", {
      method: "POST",
      cookie,
      body: JSON.stringify({
        folder: "posts",
        contentType: "image/png",
        contentLength: 1024 * 500,
      }),
    })
    expect(res.status).toBe(201)

    const body = (await res.json()) as {
      uploadUrl: string
      headers: Record<string, string>
    }
    expect(new URL(body.uploadUrl).searchParams.get("sig")).toBeTruthy()
    expect(body.headers["Content-Type"]).toBe("image/png")
    expect(body.headers["Content-Length"]).toBe(String(1024 * 500))
  })
})
