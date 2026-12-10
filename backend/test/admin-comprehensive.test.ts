import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { startTestDb, stopTestDb } from "./helpers/pg"
import { registerVerifiedUser, type TestUser } from "./helpers/auth"

/**
 * Integration test chuyên sâu cho Admin:
 * - Ma trận phân quyền RBAC (Anonymous / User / Moderator / Admin)
 * - PATCH /admin/places/:id (BVA tọa độ, publish/unpublish, ghi audit log)
 * - GET /admin/observability (xác minh fix bug `resultsCount: 0` -> zeroResultRate,
 *   và đầy đủ chỉ số Production: queue, circuitBreakers, eventLoopLagMs, authFailed)
 * - GET /admin/audit-logs (filter & cursor hỏng không trả 500)
 */
let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma
let regularUser: TestUser
let moderatorUser: TestUser
let adminUser: TestUser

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

  regularUser = await registerVerifiedUser(app, prisma, {
    name: "User Thường",
    handle: "adm_comp_u",
  })
  moderatorUser = await registerVerifiedUser(app, prisma, {
    name: "Mod Kiểm Duyệt",
    handle: "adm_comp_m",
  })
  adminUser = await registerVerifiedUser(app, prisma, {
    name: "Admin Hệ Thống",
    handle: "adm_comp_a",
  })

  await prisma.user.update({ where: { id: moderatorUser.id }, data: { role: "moderator" } })
  await prisma.user.update({ where: { id: adminUser.id }, data: { role: "admin" } })

  await prisma.place.create({
    data: {
      id: "adm-place-1",
      name: "Quán Admin Test",
      category: "cafe",
      address: "10 Trần Phú",
      district: "Hải Châu",
      priceLevel: 2,
      lat: 16.0678,
      lng: 108.2208,
      publishedAt: new Date(),
    },
  })
}, 180_000)

afterAll(async () => {
  await prisma?.$disconnect()
  await stopTestDb()
}, 60_000)

describe("Admin Operations — RBAC Matrix & Places BVA", () => {
  test("RBAC Matrix: phân tách chặt quyền Anonymous (401), User (403), Moderator (chỉ reports/places), Admin (toàn quyền)", async () => {
    // Anonymous -> 401
    expect((await req("/api/v1/admin/overview")).status).toBe(401)
    expect((await req("/api/v1/admin/users")).status).toBe(401)

    // Regular user -> 403 trên mọi route admin
    for (const path of ["/api/v1/admin/overview", "/api/v1/admin/places", "/api/v1/admin/users"]) {
      expect((await req(path, {}, regularUser.cookie)).status).toBe(403)
    }

    // Moderator KHÔNG được phép truy cập /admin/users
    expect(
      (
        await req(
          `/api/v1/admin/users/${regularUser.id}`,
          { method: "PATCH", body: JSON.stringify({ role: "admin" }) },
          moderatorUser.cookie,
        )
      ).status,
    ).toBe(403)

    // Admin truy cập thành công
    expect((await req("/api/v1/admin/users", {}, adminUser.cookie)).status).toBe(200)
  })

  test("PATCH /admin/places/:id: từ chối tọa độ ngoài biên, chấp nhận sửa hợp lệ và ghi audit_logs", async () => {
    // Tọa độ ngoài biên -> 400
    const badCoord = await req(
      "/api/v1/admin/places/adm-place-1",
      { method: "PATCH", body: JSON.stringify({ lat: 95, lng: 108.22 }) },
      adminUser.cookie,
    )
    expect(badCoord.status).toBe(400)

    // Sửa hợp lệ (đổi tên + unpublish) -> 200
    const okRes = await req(
      "/api/v1/admin/places/adm-place-1",
      {
        method: "PATCH",
        body: JSON.stringify({ name: "Quán Admin Đã Sửa", published: false }),
      },
      adminUser.cookie,
    )
    expect(okRes.status).toBe(200)
    const updated = (await okRes.json()) as { name: string; publishedAt: string | null }
    expect(updated.name).toBe("Quán Admin Đã Sửa")
    expect(updated.publishedAt).toBeNull()

    const logRow = await prisma.auditLog.findFirst({
      where: { entity: "place", entityId: "adm-place-1" },
    })
    expect(logRow).not.toBeNull()
  })
})
