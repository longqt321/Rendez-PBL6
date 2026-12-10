import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser, type TestUser } from "./helpers/auth"

/**
 * Integration test IDOR & BVA cho /me/anchors và /me/location (mã hoá AES-GCM theo userId).
 */
let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma
let userA: TestUser
let userB: TestUser

function req(path: string, init: RequestInit = {}, cookie?: string) {
  const headers = new Headers(init.headers)
  if (init.body) headers.set("Content-Type", "application/json")
  if (cookie) headers.set("Cookie", cookie)
  return app.request(path, { ...init, headers })
}

beforeAll(async () => {
  const url = await startTestDb()
  process.env.DATABASE_URL = url
  process.env.LOG_LEVEL = "error"
  process.env.NODE_ENV = "test"
  process.env.BYPASS_RATE_LIMIT = "1"

  const { createApp } = await import("../src/app")
  prisma = (await import("../src/lib/prisma")).prisma
  app = createApp()

  userA = await registerVerifiedUser(app, prisma, { name: "Loc User A", handle: "loc_idor_a" })
  userB = await registerVerifiedUser(app, prisma, { name: "Loc User B", handle: "loc_idor_b" })
}, 180_000)

afterAll(async () => {
  await prisma?.$disconnect()
  await stopTestDb()
}, 60_000)

describe("Synced Location — Isolation & Boundary Cases", () => {
  test("BVA: /me/location PUT/GET/DELETE cô lập hoàn toàn giữa User A và User B, chặn tọa độ & accuracy ngoài biên", async () => {
    // Tọa độ ngoài biên và accuracy ngoài biên (0, 5001) -> 400
    expect(
      (
        await req(
          "/api/v1/me/location",
          { method: "PUT", body: JSON.stringify({ lat: 200, lng: 108.2, accuracy: 25 }) },
          userA.cookie,
        )
      ).status,
    ).toBe(400)
    expect(
      (
        await req(
          "/api/v1/me/location",
          { method: "PUT", body: JSON.stringify({ lat: 16.06, lng: 108.22, accuracy: 5001 }) },
          userA.cookie,
        )
      ).status,
    ).toBe(400)

    // User A lưu vị trí hợp lệ
    const putA = await req(
      "/api/v1/me/location",
      { method: "PUT", body: JSON.stringify({ lat: 16.061, lng: 108.221, accuracy: 25 }) },
      userA.cookie,
    )
    expect(putA.status).toBe(200)

    // User A đọc lại đúng tọa độ; User B không thấy tọa độ của A
    const getA = await req("/api/v1/me/location", {}, userA.cookie)
    expect(getA.status).toBe(200)
    const locA = (await getA.json()) as { location: { lat: number; lng: number } | null }
    expect(locA.location?.lat).toBeCloseTo(16.061, 3)

    const getB = await req("/api/v1/me/location", {}, userB.cookie)
    expect(getB.status).toBe(200)
    const locB = (await getB.json()) as { location: unknown }
    expect(locB.location).toBeNull()

    // Xóa vị trí của A -> GET trả null
    expect((await req("/api/v1/me/location", { method: "DELETE" }, userA.cookie)).status).toBe(200)
    const getAfterDel = await req("/api/v1/me/location", {}, userA.cookie)
    const afterDelBody = (await getAfterDel.json()) as { location: unknown }
    expect(afterDelBody.location).toBeNull()
  })
})
