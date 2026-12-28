import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser } from "./helpers/auth"

let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma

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

function call(path: string, init: RequestInit & { cookie?: string } = {}, remoteAddress?: string) {
  const headers = new Headers(init.headers)
  if (init.body) headers.set("Content-Type", "application/json")
  if (init.cookie) headers.set("Cookie", init.cookie)
  return remoteAddress
    ? app.request(path, { ...init, headers }, { remoteAddress })
    : app.request(path, { ...init, headers })
}

describe("rate limit + hạ tầng", () => {
  test("GET /readyz trả 200 khi DB sống", async () => {
    const res = await call("/readyz")
    expect(res.status).toBe(200)
    expect(((await res.json()) as { status: string }).status).toBe("ok")
  })

  test("CHECK price_level 1–3 ở DB (migration 11) — chốt cuối, không clamp khi đọc", async () => {
    const constraints = await prisma.$queryRaw<{ conname: string }[]>`
      SELECT conname FROM pg_constraint
      WHERE conrelid = 'places'::regclass AND conname = 'places_price_level_check'
    `
    expect(constraints).toHaveLength(1)

    let blocked = false
    try {
      await prisma.$executeRaw`
        INSERT INTO places (id, name, address, city, category, price_level, updated_at)
        VALUES ('00000000-0000-0000-0000-000000000000', 'test-price', 'x', 'Đà Nẵng',
                'cafe'::place_category, 9, now())
      `
    } catch {
      blocked = true
    }
    expect(blocked).toBe(true)
  })

  test("rate limit: vượt ngưỡng POST /session trả 429 kèm Retry-After", async () => {
    let lastStatus = 0
    let retryAfter = ""
    for (let i = 0; i < 21; i++) {
      const res = await call(
        "/api/v1/session",
        {
          method: "POST",
          body: JSON.stringify({ email: `rl_${suffix}@rendez.test`, password: "sai-mat-khau" }),
        },
        "203.0.113.10",
      )
      lastStatus = res.status
      retryAfter = res.headers.get("Retry-After") ?? ""
    }
    expect(lastStatus).toBe(429)
    expect(Number(retryAfter)).toBeGreaterThan(0)

    const otherIp = await call(
      "/api/v1/session",
      {
        method: "POST",
        body: JSON.stringify({ email: `rl_${suffix}@rendez.test`, password: "sai-mat-khau" }),
      },
      "203.0.113.20",
    )
    expect(otherIp.status).toBe(401)
  })

  test("body limit: request > 1MB trả 413 JSON {message}", async () => {
    const res = await call("/api/v1/places", { method: "POST", body: "x".repeat(1024 * 1024 + 1) })
    expect(res.status).toBe(413)
    expect(((await res.json()) as { message: string }).message).toBeTruthy()
  })

  test("POST /media cần đăng nhập", async () => {
    const res = await call("/api/v1/media", {
      method: "POST",
      body: JSON.stringify({ folder: "posts", contentType: "image/jpeg" }),
    })
    expect(res.status).toBe(401)
  })

  test("POST /media trả URL upload kho cục bộ không cần cấu hình ngoài", async () => {
    const cookie = (
      await registerVerifiedUser(app, prisma, {
        name: "Người Ảnh",
        email: `media_${suffix}@rendez.test`,
        handle: `media_${suffix}`,
      })
    ).cookie

    const res = await call("/api/v1/media", {
      method: "POST",
      cookie,
      body: JSON.stringify({ folder: "posts", contentType: "image/jpeg" }),
    })
    expect(res.status).toBe(201)
    const body = (await res.json()) as { uploadUrl: string; publicUrl: string }
    expect(body.uploadUrl).toContain("/api/v1/media/upload/")
    expect(body.publicUrl).toContain("/api/v1/media/files/")
  })
})
