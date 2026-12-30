import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser } from "./helpers/auth"

let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma
let getRecommendedPlaces: typeof import("../src/lib/recommendations").getRecommendedPlaces

const suffix = Math.random().toString(36).slice(2, 8)

const onboardingPayload = {
  vibes: ["cafe", "restaurant", "bar"],
  priceLevel: 2 as const,
  districts: ["Hải Châu"],
  needs: ["work_study", "friends"],
  timeSlots: ["morning", "evening"],
  amenities: ["wifi", "quiet"],
  companions: ["solo", "close_friends"],
}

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

  test("GET/PUT /me/taste đã bị ẩn (404)", async () => {
    const get = await call("/api/v1/me/taste", { cookie })
    expect(get.status).toBe(404)

    const put = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify({ vibes: ["cafe"], priceLevel: 1, districts: [] }),
    })
    expect(put.status).toBe(404)
  })

  test("POST /onboarding/complete ghi đầy đủ và /me ẩn taste", async () => {
    const res = await call("/api/v1/onboarding/complete", {
      method: "POST",
      cookie,
      body: JSON.stringify(onboardingPayload),
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ onboardingCompleted: true })
    expect("taste" in (body as Record<string, unknown>)).toBe(false)

    const stored = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true, onboardingCompletedAt: true },
    })
    expect(stored?.onboardingCompletedAt).not.toBeNull()
    expect(stored?.tastePrefs).toMatchObject({
      vibes: onboardingPayload.vibes,
      priceLevel: 2,
      districts: ["Hải Châu"],
      needs: onboardingPayload.needs,
      timeSlots: onboardingPayload.timeSlots,
      amenities: onboardingPayload.amenities,
      companions: onboardingPayload.companions,
    })

    const me = await call("/api/v1/me", { cookie })
    expect(me.status).toBe(200)
    const meBody = (await me.json()) as Record<string, unknown>
    expect(meBody.onboardingCompleted).toBe(true)
    expect("taste" in meBody).toBe(false)

    const patched = await call("/api/v1/me", {
      method: "PATCH",
      cookie,
      body: JSON.stringify({ name: "Gu Ngon", bio: "", location: "", privateProfile: false }),
    })
    expect(patched.status).toBe(200)
    const patchedBody = (await patched.json()) as Record<string, unknown>
    expect(patchedBody.onboardingCompleted).toBe(true)
    expect("taste" in patchedBody).toBe(false)
  })

  test("Cold-start dùng PR-STEM khi có taste", async () => {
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
      expect("taste" in item).toBe(false)
    }
  })
})

describe("Hybrid onboarding signals", () => {
  test("onboardingPlaceBoost deterministic, capped và phản ánh nhu cầu/tiện ích/giờ mở", async () => {
    const helpers = await import("../src/lib/taste-profile")
    const now = new Date("2026-12-30T03:00:00.000Z")
    const taste = helpers.buildTastePrefsRecord({
      vibes: ["cafe"],
      priceLevel: 2,
      districts: [],
      needs: ["work_study"],
      timeSlots: ["morning"],
      amenities: ["wifi", "quiet"],
      companions: ["solo"],
      updatedAt: now.toISOString(),
    })
    const matchedPlace = {
      category: "cafe",
      name: "Quiet Work Cafe",
      tags: ["wifi", "yên tĩnh"],
      description: "Không gian yên tĩnh để làm việc",
      opening_hours: "07:00-22:00",
    }
    const unmatchedPlace = {
      category: "bar",
      name: "Late Bar",
      tags: ["ồn ào"],
      description: "Nhạc mạnh",
      opening_hours: "20:00-23:00",
    }
    const matched = helpers.onboardingPlaceBoost(taste, matchedPlace, now)
    const unmatched = helpers.onboardingPlaceBoost(taste, unmatchedPlace, now)
    expect(matched).toBeGreaterThan(0)
    expect(matched).toBeLessThanOrEqual(helpers.MAX_ONBOARDING_BOOST)
    expect(matched).toBeGreaterThan(unmatched)
    expect(helpers.onboardingPlaceBoost(taste, matchedPlace, now)).toBe(matched)

    const older = { ...taste, updatedAt: "2026-10-01T00:00:00.000Z" }
    expect(helpers.onboardingDecayFactor(older, now)).toBeLessThan(
      helpers.onboardingDecayFactor(taste, now),
    )
  })

  test("Thompson Beta ổn định theo seed, nằm trong [0,1], alpha cao hơn với vibe đã chọn", async () => {
    const helpers = await import("../src/lib/taste-profile")
    const taste = helpers.buildTastePrefsRecord({
      vibes: ["cafe"],
      priceLevel: 1,
      districts: [],
      needs: ["work_study"],
      timeSlots: ["morning"],
      amenities: [],
      companions: ["solo"],
      updatedAt: "2026-12-30T00:00:00.000Z",
    })
    expect(helpers.thompsonCategoryAlpha(taste, "cafe")).toBeGreaterThan(
      helpers.thompsonCategoryAlpha(taste, "bar"),
    )
    const sampleA = helpers.sampleCategoryThompson(
      taste,
      "cafe",
      { positive: 2, negative: 1 },
      helpers.createSeededRng("seed-1"),
    )
    const sampleB = helpers.sampleCategoryThompson(
      taste,
      "cafe",
      { positive: 2, negative: 1 },
      helpers.createSeededRng("seed-1"),
    )
    expect(sampleA).toBe(sampleB)
    expect(sampleA).toBeGreaterThanOrEqual(0)
    expect(sampleA).toBeLessThanOrEqual(1)
    expect(
      helpers.isThompsonExplorationActive(taste, helpers.THOMPSON_EXPLORATION_MAX_EVENTS),
    ).toBe(false)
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
    const onboarding = await call("/api/v1/onboarding/complete", {
      method: "POST",
      cookie: ownerCookie,
      body: JSON.stringify({
        vibes: ["cafe", "restaurant", "bakery"],
        priceLevel: 1,
        districts: [],
        needs: ["work_study"],
        timeSlots: ["morning"],
        amenities: ["quiet", "wifi"],
        companions: ["solo"],
      }),
    })
    expect(onboarding.status).toBe(200)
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

  test("Tín hiệu onboarding mới (needs/timeSlots/amenities/companions) vào satisfaction", async () => {
    const owner = await prisma.user.findFirst({ where: { handle: `gce_owner_${suffix}` } })
    expect(owner).not.toBeNull()
    await prisma.user.update({
      where: { id: owner!.id },
      data: {
        tastePrefs: {
          vibes: [],
          priceLevel: null,
          districts: [],
          needs: ["late_night"],
          timeSlots: ["late_night"],
          amenities: ["late_open"],
          companions: ["close_friends"],
          updatedAt: new Date().toISOString(),
        },
      },
    })
    await prisma.roomMember.deleteMany({ where: { userId: owner!.id } })
    const createRes = await call("/api/v1/rooms", {
      method: "POST",
      cookie: ownerCookie,
      body: JSON.stringify({ name: "Phòng Onboarding Mới" }),
    })
    expect(createRes.status).toBe(201)
    const code2 = ((await createRes.json()) as { code: string }).code
    const joinRes = await call(`/api/v1/rooms/${code2}/join`, {
      method: "POST",
      body: JSON.stringify({ displayName: "Khách Mới" }),
    })
    expect(joinRes.status).toBe(200)
    const res = await call(`/api/v1/rooms/${code2}/recommendations`, { cookie: ownerCookie })
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      items: Array<{ satisfactionByMember: unknown[]; minSatisfaction: number }>
      groupInsight: { signalCount: number; strategy: string; consensus: number }
    }
    expect(body.groupInsight.signalCount).toBe(1)
    expect(["aligned", "balanced", "conflict"]).toContain(body.groupInsight.strategy)
    expect(body.items.length).toBeGreaterThan(0)
    expect(body.items.some((item) => item.satisfactionByMember.length > 0)).toBe(true)
  })

  test("Gu xung đột -> strategy conflict và consensus thấp", async () => {
    const owner = await prisma.user.findFirst({ where: { handle: `gce_owner_${suffix}` } })
    if (owner) await prisma.roomMember.deleteMany({ where: { userId: owner.id } })
    await prisma.user.update({
      where: { id: owner!.id },
      data: {
        tastePrefs: {
          vibes: ["cafe"],
          priceLevel: 1,
          districts: [],
          needs: ["work_study"],
          timeSlots: ["morning"],
          amenities: ["quiet"],
          companions: ["solo"],
          updatedAt: new Date().toISOString(),
        },
      },
    })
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
