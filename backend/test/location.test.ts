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

describe("Location anchors, landmarks & synced GPS", () => {
  test("GET /landmarks trả về danh sách địa danh công khai của thành phố", async () => {
    const res = await app.request("/api/v1/landmarks")
    expect(res.status).toBe(200)
    const body = (await res.json()) as { items: Array<{ slug: string; name: string }> }
    expect(body.items.length).toBeGreaterThanOrEqual(3)
    const slugs = body.items.map((x) => x.slug)
    expect(slugs).toContain("cau-rong")
    expect(slugs).toContain("cau-song-han")
    expect(slugs).toContain("tuong-dai-me-nhu")
  })

  test("PUT/GET/DELETE /me/location chặn accuracy > 150m và đồng bộ chính xác", async () => {
    const user = await registerVerifiedUser(app, prisma, {
      name: "GPS User",
      handle: `gps_${suffix}`,
    })

    const bad = await app.request("/api/v1/me/location", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: user.cookie },
      body: JSON.stringify({ lat: 16.05, lng: 108.2, accuracy: 5001 }),
    })
    expect(bad.status).toBe(400)

    const good = await app.request("/api/v1/me/location", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: user.cookie },
      body: JSON.stringify({ lat: 16.0544, lng: 108.2022, accuracy: 18 }),
    })
    expect(good.status).toBe(200)

    const getRes = await app.request("/api/v1/me/location", {
      headers: { cookie: user.cookie },
    })
    expect(getRes.status).toBe(200)
    const getBody = (await getRes.json()) as {
      location: { lat: number; lng: number; accuracy: number } | null
    }
    expect(getBody.location?.lat).toBe(16.0544)
    expect(getBody.location?.lng).toBe(108.2022)
    expect(getBody.location?.accuracy).toBe(18)

    const delRes = await app.request("/api/v1/me/location", {
      method: "DELETE",
      headers: { cookie: user.cookie },
    })
    expect(delRes.status).toBe(200)

    const afterDel = await app.request("/api/v1/me/location", {
      headers: { cookie: user.cookie },
    })
    const afterBody = (await afterDel.json()) as { location: null }
    expect(afterBody.location).toBeNull()
  })

  test("HMAC 1 chiều không chứa userId gốc và mã hóa AES-256-GCM cô lập theo userId", async () => {
    const { decryptJsonForUser, encryptJsonForUser, hmacIdentifier } =
      await import("../src/lib/crypto")
    const userA = await registerVerifiedUser(app, prisma, {
      name: "Enc User A",
      handle: `enc_a_${suffix}`,
    })
    const userB = await registerVerifiedUser(app, prisma, {
      name: "Enc User B",
      handle: `enc_b_${suffix}`,
    })

    const sealed = encryptJsonForUser(userA.id, { lat: 16.0544, lng: 108.2022 })
    expect(sealed.startsWith("v1.")).toBe(true)
    expect(decryptJsonForUser<{ lat: number }>(userA.id, sealed)?.lat).toBe(16.0544)
    expect(decryptJsonForUser(userB.id, sealed)).toBeNull()

    // HMAC 1 chiều không chứa userId gốc
    const hashed = hmacIdentifier("location", userA.id)
    expect(hashed).toHaveLength(64)
    expect(hashed).not.toContain(userA.id)
  })
})
