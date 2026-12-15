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
  process.env.R2_ACCOUNT_ID = "acct-test"
  process.env.R2_ACCESS_KEY_ID = "AKIDTEST"
  process.env.R2_SECRET_ACCESS_KEY = "s".repeat(32)
  process.env.R2_BUCKET = "rendez-media"
  process.env.R2_PUBLIC_BASE_URL = "https://cdn.rendez.test"

  const { createApp } = await import("../src/app")
  prisma = (await import("../src/lib/prisma")).prisma
  app = createApp()
}, 180_000)

afterAll(async () => {
  await prisma?.$disconnect()
  await stopTestDb()
}, 60_000)

async function register(name: string, handle: string): Promise<string> {
  return (await registerVerifiedUser(app, prisma, { name, handle })).cookie
}

function requestMedia(cookie: string) {
  return app.request("/api/v1/media", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ folder: "posts", contentType: "image/jpeg" }),
  })
}

describe("rate limit theo user", () => {
  test("user vượt 60 URL/giờ nhận 429; user khác cùng IP vẫn dùng được", async () => {
    const cookieA = await register("Người A", `rl_a_${suffix}`)
    const cookieB = await register("Người B", `rl_b_${suffix}`)

    for (let i = 0; i < 60; i += 1) {
      const res = await requestMedia(cookieA)
      expect(res.status).toBe(201)
    }

    const blocked = await requestMedia(cookieA)
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get("Retry-After")).not.toBeNull()

    const resB = await requestMedia(cookieB)
    expect(resB.status).toBe(201)
  }, 60_000)
})
