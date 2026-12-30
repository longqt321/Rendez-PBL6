import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser } from "./helpers/auth"

let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma
let getRecommendedPlaces: typeof import("../src/lib/recommendations").getRecommendedPlaces

const suffix = Math.random().toString(36).slice(2, 8)

const validPayload = {
  vibes: ["cafe", "restaurant", "dessert"],
  priceLevel: 2,
  districts: ["Hải Châu", "Sơn Trà"],
  needs: ["date", "work_study"],
  timeSlots: ["morning", "evening"],
  amenities: ["quiet", "view"],
  companions: ["partner", "solo"],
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

describe("Forced onboarding completion API", () => {
  let cookie = ""
  let userId = ""

  beforeAll(async () => {
    const user = await registerVerifiedUser(app, prisma, {
      name: "Onboard Mới",
      handle: `onboard_${suffix}`,
    })
    cookie = user.cookie
    userId = user.id
  })

  test("user mới có onboardingCompleted=false, không lộ taste", async () => {
    const me = await call("/api/v1/me", { cookie })
    expect(me.status).toBe(200)
    const meBody = (await me.json()) as Record<string, unknown>
    expect(meBody.onboardingCompleted).toBe(false)
    expect("taste" in meBody).toBe(false)

    const status = await call("/api/v1/onboarding/status", { cookie })
    expect(status.status).toBe(200)
    expect(await status.json()).toEqual({ onboardingCompleted: false })
  })

  test("POST /onboarding/complete cần đăng nhập", async () => {
    const res = await call("/api/v1/onboarding/complete", {
      method: "POST",
      body: JSON.stringify(validPayload),
    })
    expect(res.status).toBe(401)
  })

  test("POST /onboarding/complete validate dữ liệu chặt", async () => {
    const cases: Record<string, unknown>[] = [
      { ...validPayload, vibes: ["cafe", "restaurant"] },
      { ...validPayload, priceLevel: null },
      { ...validPayload, priceLevel: 4 },
      { ...validPayload, needs: [] },
      { ...validPayload, timeSlots: [] },
      { ...validPayload, companions: [] },
      { ...validPayload, vibes: ["cafe", "cafe", "bar"] },
      { ...validPayload, needs: ["date", "date"] },
      { ...validPayload, districts: ["Quận 1"] },
      { ...validPayload, foo: true },
    ]
    for (const payload of cases) {
      const missingPrice = { ...payload }
      delete missingPrice.priceLevel
      const res = await call("/api/v1/onboarding/complete", {
        method: "POST",
        cookie,
        body: JSON.stringify(missingPrice),
      })
      expect(res.status).toBe(400)
    }

    const extra = await call("/api/v1/onboarding/complete", {
      method: "POST",
      cookie,
      body: JSON.stringify({ ...validPayload, unexpected: "x" }),
    })
    expect(extra.status).toBe(400)
  })

  test("POST /onboarding/complete thành công, lưu taste và ẩn khỏi API", async () => {
    const res = await call("/api/v1/onboarding/complete", {
      method: "POST",
      cookie,
      body: JSON.stringify(validPayload),
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ onboardingCompleted: true })
    expect("taste" in (body as Record<string, unknown>)).toBe(false)

    const stored = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true, onboardingCompletedAt: true },
    })
    expect(stored?.onboardingCompletedAt).toBeInstanceOf(Date)
    expect(stored?.tastePrefs).toMatchObject({
      ...validPayload,
    })

    const me = await call("/api/v1/me", { cookie })
    const meBody = (await me.json()) as Record<string, unknown>
    expect(meBody.onboardingCompleted).toBe(true)
    expect("taste" in meBody).toBe(false)

    const status = await call("/api/v1/onboarding/status", { cookie })
    expect(await status.json()).toEqual({ onboardingCompleted: true })

    const login = await call("/api/v1/session", {
      method: "POST",
      body: JSON.stringify({
        email: `onboard_${suffix}@rendez.test`,
        password: "password123",
      }),
    })
    expect(login.status).toBe(200)
    const loginBody = (await login.json()) as Record<string, unknown>
    expect(loginBody.onboardingCompleted).toBe(true)
    expect("taste" in loginBody).toBe(false)

    const getTaste = await call("/api/v1/me/taste", { cookie })
    expect(getTaste.status).toBe(404)
    const putTaste = await call("/api/v1/me/taste", {
      method: "PUT",
      cookie,
      body: JSON.stringify(validPayload),
    })
    expect(putTaste.status).toBe(404)
  })

  test("POST lần hai trả 409 và không ghi đè taste", async () => {
    const before = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true, onboardingCompletedAt: true },
    })
    const res = await call("/api/v1/onboarding/complete", {
      method: "POST",
      cookie,
      body: JSON.stringify({
        ...validPayload,
        vibes: ["bar", "bakery", "entertainment"],
        needs: ["late_night"],
      }),
    })
    expect(res.status).toBe(409)
    const body = (await res.json()) as { message: string }
    expect(body.message).toBe("Bạn đã hoàn thành onboarding")

    const after = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true, onboardingCompletedAt: true },
    })
    expect(after?.tastePrefs).toEqual(before?.tastePrefs)
    expect(after?.onboardingCompletedAt?.getTime()).toBe(before?.onboardingCompletedAt?.getTime())
  })

  test("PATCH /me không thể sửa tastePrefs hay onboardingCompletedAt", async () => {
    const before = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true, onboardingCompletedAt: true },
    })
    const res = await call("/api/v1/me", {
      method: "PATCH",
      cookie,
      body: JSON.stringify({
        name: "Tên Đã Sửa",
        tastePrefs: { vibes: ["bar"] },
        onboardingCompletedAt: null,
        onboardingCompleted: false,
      }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body.onboardingCompleted).toBe(true)
    expect("taste" in body).toBe(false)

    const after = await prisma.user.findUnique({
      where: { id: userId },
      select: { tastePrefs: true, onboardingCompletedAt: true, name: true },
    })
    expect(after?.name).toBe("Tên Đã Sửa")
    expect(after?.tastePrefs).toEqual(before?.tastePrefs)
    expect(after?.onboardingCompletedAt?.getTime()).toBe(before?.onboardingCompletedAt?.getTime())

    const onlyHidden = await call("/api/v1/me", {
      method: "PATCH",
      cookie,
      body: JSON.stringify({ tastePrefs: { vibes: ["bar"] } }),
    })
    expect(onlyHidden.status).toBe(400)
  })

  test("Recommendations dùng onboarding prefs và response không lộ taste", async () => {
    const res = await getRecommendedPlaces({ userId, anonId: null }, 5)
    expect(res.items.length).toBeGreaterThan(0)
    expect(res.items.length).toBeLessThanOrEqual(5)
    expect(res.seedCount).toBeGreaterThan(0)
    for (const item of res.items) {
      expect(item.id).toBeDefined()
      expect("taste" in item).toBe(false)
    }
  })
})
