import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser } from "./helpers/auth"

let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma
let getRecommendedPlaces: typeof import("../src/lib/recommendations").getRecommendedPlaces

const suffix = Math.random().toString(36).slice(2, 8)

beforeAll(async () => {
  const url = await startTestDb()
  process.env.DATABASE_URL = url
  process.env.LOG_LEVEL = "error"
  process.env.NODE_ENV = "test"
  process.env.BYPASS_RATE_LIMIT = "1"

  const { createApp } = await import("../src/app")
  prisma = (await import("../src/lib/prisma")).prisma
  getRecommendedPlaces = (await import("../src/lib/recommendations")).getRecommendedPlaces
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

function roomCookie(res: Response, code: string): string {
  const raw = res.headers.getSetCookie().find((cookie) => cookie.startsWith(`rendez_room_${code}=`))
  expect(raw).toBeDefined()
  return raw!.split(";")[0] ?? ""
}

describe("Taste profile API", () => {
  let cookie = ""
  let userId = ""

  beforeAll(async () => {
    const user = await registerVerifiedUser(app, prisma, {
      name: "Gu Ngon",
      handle: `taste_${suffix}`,
    })
    cookie = user.cookie
    userId = user.id
  })

  test("GET /me/taste cần đăng nhập", async () => {
    const res = await call("/api/v1/me/taste")
    expect(res.status).toBe(401)
  })

  test("GET /me/taste mặc định rỗng và GET /me có taste", async () => {
    const res = await call("/api/v1/me/taste", { cookie })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { taste: Record<string, unknown> }
    expect(body.taste).toEqual({ vibes: [], priceLevel: null, districts: [], updatedAt: null })

    const me = await call("/api/v1/me", { cookie })
    expect(me.status).toBe(200)
    const meBody = (await me.json()) as { taste: Record<string, unknown> }
    expect(meBody.taste).toEqual(body.taste)
  })

  test("PUT /me/taste validate dữ liệu sai", async () => {
    const badVibe = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({ vibes: ["khong_co"] }),
    })
    expect(badVibe.status).toBe(400)

    const badDistrict = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({ districts: ["Quận 1"] }),
    })
    expect(badDistrict.status).toBe(400)

    const dupVibes = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({ vibes: ["cafe", "cafe"] }),
    })
    expect(dupVibes.status).toBe(400)

    const tooManyDistricts = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({
        districts: [
          "Hải Châu",
          "Hòa Cường",
          "Thanh Khê",
          "An Khê",
          "An Hải",
          "Sơn Trà",
          "Ngũ Hành Sơn",
        ],
      }),
    })
    expect(tooManyDistricts.status).toBe(400)

    const extraField = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({ vibes: ["cafe"], foo: true }),
    })
    expect(extraField.status).toBe(400)
  })

  test("PUT /me/taste ghi đầy đủ, persistence và /me phản ánh", async () => {
    const res = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({
        vibes: ["cafe", "restaurant"],
        priceLevel: 2,
        districts: ["Hải Châu"],
      }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      taste: {
        vibes: string[]
        priceLevel: number | null
        districts: string[]
        updatedAt: string | null
      }
    }
    expect(body.taste.vibes).toEqual(["cafe", "restaurant"])
    expect(body.taste.priceLevel).toBe(2)
    expect(body.taste.districts).toEqual(["Hải Châu"])
    expect(typeof body.taste.updatedAt).toBe("string")

    const stored = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true },
    })
    expect(stored?.tastePrefs).toMatchObject({ vibes: ["cafe", "restaurant"], priceLevel: 2 })

    const get = await call("/api/v1/me/taste", { cookie })
    expect(await get.json()).toEqual(body)

    const me = (await (await call("/api/v1/me", { cookie })).json()) as { taste: unknown }
    expect(me.taste).toEqual(body.taste)

    const patched = await call("/api/v1/me", {
      method: "PATCH",
      cookie,
      body: JSON.stringify({ name: "Gu Ngon", bio: "", location: "", privateProfile: false }),
    })
    expect(patched.status).toBe(200)
    const patchedBody = (await patched.json()) as { taste: unknown }
    expect(patchedBody.taste).toEqual(body.taste)
  })

  test("PUT /me/taste body là full state, thiếu field -> reset", async () => {
    const res = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({}),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      taste: { vibes: string[]; priceLevel: null; districts: string[] }
    }
    expect(body.taste.vibes).toEqual([])
    expect(body.taste.priceLevel).toBeNull()
    expect(body.taste.districts).toEqual([])
  })

  test("Cold-start dùng PR-STEM khi có taste", async () => {
    const put = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({ vibes: ["cafe"], priceLevel: 1, districts: ["Hải Châu"] }),
    })
    expect(put.status).toBe(200)

    const res = await getRecommendedPlaces({ userId, anonId: null }, 5)
    expect(res.strategy).toBe("cold-start")
    expect(res.items.length).toBeGreaterThan(0)
    expect(res.seedCount).toBeGreaterThan(0)
    for (const item of res.items) {
      expect(item.explain?.model).toBe("PR-STEM")
      expect(item.explain?.summary.startsWith("Hợp gu")).toBe(true)
      expect(item.explain?.factors.length).toBeGreaterThan(0)
      expect(item.explain?.factors.length).toBeLessThanOrEqual(3)
      const totalPct = item.explain?.factors.reduce((sum, factor) => sum + factor.pct, 0)
      expect(totalPct).toBe(100)
    }
  })
})

describe("GCE room recommendations", () => {
  let ownerCookie = ""
  let roomCode = ""
  let guestCookie = ""

  beforeAll(async () => {
    const owner = await registerVerifiedUser(app, prisma, {
      name: "Chủ GCE",
      handle: `gce_owner_${suffix}`,
    })
    ownerCookie = owner.cookie

    const createRes = await call("/api/v1/rooms", {
      method: "POST",
      cookie: ownerCookie,
      body: JSON.stringify({ name: "Phòng GCE" }),
    })
    expect(createRes.status).toBe(201)
    roomCode = ((await createRes.json()) as { code: string }).code

    const joinRes = await call(`/api/v1/rooms/${roomCode}/join`, {
      method: "POST",
      body: JSON.stringify({ displayName: "Khách GCE" }),
    })
    expect(joinRes.status).toBe(200)
    guestCookie = roomCookie(joinRes, roomCode)
  })

  test("Không có tín hiệu -> fallback heuristic, consensus 50, balanced", async () => {
    const res = await call(`/api/v1/rooms/${roomCode}/recommendations`, { cookie: ownerCookie })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      items: Array<{
        score: number
        groupScore: number
        consensus: number
        minSatisfaction: number
        satisfactionByMember: unknown[]
        reasons: string[]
      }>
      groupInsight: {
        consensus: number
        strategy: string
        memberCount: number
        signalCount: number
        summary: string
      }
    }
    expect(body.groupInsight.consensus).toBe(50)
    expect(body.groupInsight.strategy).toBe("balanced")
    expect(body.groupInsight.signalCount).toBe(0)
    expect(body.groupInsight.memberCount).toBe(2)
    expect(body.groupInsight.summary.length).toBeGreaterThan(0)
    expect(body.items.length).toBeGreaterThan(0)
    for (const item of body.items) {
      expect(item.groupScore).toBeGreaterThanOrEqual(0)
      expect(item.groupScore).toBeLessThanOrEqual(1)
      expect(item.consensus).toBe(50)
      expect(item.satisfactionByMember).toEqual([])
      expect(item.minSatisfaction).toBe(0)
    }
  })

  test("Có tín hiệu taste + criteria -> groupScore, satisfactionByMember, reasons", async () => {
    await call("/api/v1/me/taste", {
      method: "PUT",
      cookie: ownerCookie,
      body: JSON.stringify({ vibes: ["cafe"], priceLevel: 1, districts: [] }),
    })
    const proposal = await call(`/api/v1/rooms/${roomCode}/proposals`, {
      method: "POST",
      cookie: guestCookie,
      body: JSON.stringify({ kind: "include", field: "category", value: "cafe" }),
    })
    expect(proposal.status).toBe(201)

    const res = await call(`/api/v1/rooms/${roomCode}/recommendations`, {
      cookie: ownerCookie,
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      items: Array<{
        score: number
        groupScore: number
        consensus: number
        minSatisfaction: number
        satisfactionByMember: Array<{
          memberId: string
          displayName: string
          score: number
          matchesCriteria: boolean
        }>
        reasons: string[]
      }>
      groupInsight: { consensus: number; strategy: string; signalCount: number; summary: string }
    }
    expect(body.groupInsight.signalCount).toBe(2)
    expect(body.groupInsight.consensus).toBeGreaterThanOrEqual(0)
    expect(body.groupInsight.consensus).toBeLessThanOrEqual(100)
    expect(["aligned", "balanced", "conflict"]).toContain(body.groupInsight.strategy)
    expect(body.items.length).toBeGreaterThan(0)
    const first = body.items[0]!
    expect(first.groupScore).toBeGreaterThanOrEqual(0)
    expect(first.groupScore).toBeLessThanOrEqual(1)
    expect(first.minSatisfaction).toBeGreaterThanOrEqual(0)
    expect(first.minSatisfaction).toBeLessThanOrEqual(1)
    expect(first.satisfactionByMember.length).toBeGreaterThan(0)
    for (const entry of first.satisfactionByMember) {
      expect(typeof entry.memberId).toBe("string")
      expect(typeof entry.displayName).toBe("string")
      expect(entry.score).toBeGreaterThanOrEqual(0)
      expect(entry.score).toBeLessThanOrEqual(1)
      expect(typeof entry.matchesCriteria).toBe("boolean")
    }
    expect(
      first.reasons.some((reason) => reason === "Hợp gu cá nhân" || reason.startsWith("Hợp ")),
    ).toBe(true)
  })

  test("Gu xung đột -> strategy conflict và consensus thấp", async () => {
    const owner = await prisma.user.findFirst({ where: { handle: `gce_owner_${suffix}` } })
    if (owner) await prisma.roomMember.deleteMany({ where: { userId: owner.id } })
    const createRes = await call("/api/v1/rooms", {
      method: "POST",
      cookie: ownerCookie,
      body: JSON.stringify({ name: "Phòng Xung Đột" }),
    })
    expect(createRes.status).toBe(201)
    const code2 = ((await createRes.json()) as { code: string }).code
    const joinRes = await call(`/api/v1/rooms/${code2}/join`, {
      method: "POST",
      body: JSON.stringify({ displayName: "Khách Bar" }),
    })
    expect(joinRes.status).toBe(200)
    const cookie2 = roomCookie(joinRes, code2)
    const proposal = await call(`/api/v1/rooms/${code2}/proposals`, {
      method: "POST",
      cookie: cookie2,
      body: JSON.stringify({ kind: "include", field: "category", value: "bar" }),
    })
    expect(proposal.status).toBe(201)
    const res = await call(`/api/v1/rooms/${code2}/recommendations`, { cookie: ownerCookie })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      groupInsight: { consensus: number; strategy: string; summary: string }
    }
    expect(body.groupInsight.strategy).toBe("conflict")
    expect(body.groupInsight.consensus).toBeLessThan(50)
    expect(body.groupInsight.summary).toContain("khác biệt")
  })
})
