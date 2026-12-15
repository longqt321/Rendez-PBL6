import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { pageMetaSchema, pageSchema, placeSchema } from "@rendez/schema"
import { startTestDb, stopTestDb } from "./helpers/pg"

let app: Awaited<ReturnType<typeof import("../src/app").createApp>>
let prisma: typeof import("../src/lib/prisma").prisma

const placePageSchema = pageSchema(placeSchema)

interface ListJson<T = unknown> {
  items: T[]
  next: string | null
  meta?: {
    tookMs: number
    cacheHit: boolean
    totalResults: number
    didYouMean?: string | null
  }
}

interface SearchPlaceJson {
  id: string
  name: string
  district?: string
}

beforeAll(async () => {
  const url = await startTestDb()
  process.env.DATABASE_URL = url
  process.env.LOG_LEVEL = "error"
  process.env.NODE_ENV = "test"

  const { createApp } = await import("../src/app")
  prisma = (await import("../src/lib/prisma")).prisma
  app = createApp()

  await prisma.place.createMany({
    data: [
      {
        id: "test-search-caphe-trung",
        name: "Cà phê Trung",
        address: "12 Bạch Đằng",
        city: "Đà Nẵng",
        district: "Hải Châu",
        category: "cafe",
        publishedAt: new Date(),
      },
      {
        id: "test-search-nha-hang",
        name: "Nhà Hàng Bà Bè",
        address: "45 Trần Phú",
        city: "Đà Nẵng",
        district: "Hải Châu",
        category: "restaurant",
        publishedAt: new Date(),
      },
      {
        id: "test-search-coffee-house",
        name: "The Coffee House",
        address: "88 Nguyễn Văn Linh",
        city: "Đà Nẵng",
        district: "Thanh Khê",
        category: "cafe",
        publishedAt: new Date(),
      },
      {
        id: "test-search-banh-xeo-ba-duong",
        name: "Bánh xèo Bà Dưỡng",
        address: "K280/23 Hoàng Diệu",
        city: "Đà Nẵng",
        district: "Hải Châu",
        category: "restaurant",
        publishedAt: new Date(),
      },
    ],
    skipDuplicates: true,
  })
}, 180_000)

afterAll(async () => {
  await prisma?.place.deleteMany({ where: { id: { startsWith: "test-search-" } } })
  await prisma?.$disconnect()
  await stopTestDb()
}, 60_000)

async function getJson<T>(path: string): Promise<T> {
  const res = await app.request(path)
  expect(res.status).toBe(200)
  return (await res.json()) as T
}

describe("meta của endpoint danh sách", () => {
  test("GET /places trả meta khớp pageMetaSchema, totalResults là COUNT thật", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>("/api/v1/places")
    expect(placePageSchema.safeParse(body).success).toBe(true)
    expect(pageMetaSchema.safeParse(body.meta).success).toBe(true)

    const meta = body.meta!
    expect(Number.isInteger(meta.tookMs)).toBe(true)
    expect(meta.tookMs).toBeGreaterThanOrEqual(0)

    expect(meta.cacheHit).toBe(false)
    expect(meta.totalResults).toBeGreaterThanOrEqual(body.items.length)

    const expected = await prisma.place.count({
      where: { publishedAt: { not: null }, deletedAt: null, status: { not: "closed" } },
    })
    expect(meta.totalResults).toBe(expected)
  })

  test("GET /places/map giữ `total` cũ và thêm meta cùng giá trị", async () => {
    const body = await getJson<{ items: unknown[]; total: number; meta: ListJson["meta"] }>(
      "/api/v1/places/map?bbox=108.0,15.9,108.4,16.3",
    )
    expect(body.total).toBeGreaterThanOrEqual(body.items.length)
    expect(body.meta?.totalResults).toBe(body.total)
    expect(body.meta?.cacheHit).toBe(false)
  })
})

describe("tìm kiếm nâng cao", () => {
  test("?q=caphe trung khớp 'Cà phê Trung' (dính chữ + token AND)", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>(
      "/api/v1/places?q=" + encodeURIComponent("caphe trung"),
    )
    expect(body.items.map((item) => item.id)).toContain("test-search-caphe-trung")
    expect(body.meta?.totalResults).toBeGreaterThan(0)

    expect(body.meta?.didYouMean ?? null).toBeNull()
  })

  test("?q=caphe (một token dính chữ) khớp tên có khoảng trắng", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>("/api/v1/places?q=caphe")
    expect(body.items.map((item) => item.id)).toContain("test-search-caphe-trung")
  })

  test("token AND: 'trung' + 'hai chau' cùng phải xuất hiện", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>(
      "/api/v1/places?q=" + encodeURIComponent("trung hai chau"),
    )
    expect(body.items.map((item) => item.id)).toContain("test-search-caphe-trung")

    const fixture = body.items.find((item) => item.id === "test-search-caphe-trung")
    expect(fixture?.district).toBe("Hải Châu")
  })

  test("?q= toàn ký tự đặc biệt không crash (regression Prisma.join rỗng)", async () => {
    for (const q of ["!!!", "%", "___", "--"]) {
      const body = await getJson<ListJson<SearchPlaceJson>>(
        "/api/v1/places?q=" + encodeURIComponent(q),
      )

      expect(Array.isArray(body.items)).toBe(true)
      expect(body.items.length).toBe(0)
    }
  })

  test("từ đồng nghĩa: 'quan ngon' khớp 'Nhà Hàng Bà Bè'", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>(
      "/api/v1/places?q=" + encodeURIComponent("quan ngon"),
    )
    expect(body.items.map((item) => item.id)).toContain("test-search-nha-hang")
  })

  test("từ đồng nghĩa: 'ca phe' khớp 'The Coffee House' (biến thể coffee)", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>(
      "/api/v1/places?q=" + encodeURIComponent("ca phe"),
    )
    expect(body.items.map((item) => item.id)).toContain("test-search-coffee-house")
  })

  test("q lỗi chính tả có từ khoá lexicon ('caphe trungg') → hybrid vẫn trả quán đúng", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>(
      "/api/v1/places?q=" + encodeURIComponent("caphe trungg"),
    )

    expect(body.items.map((item) => item.id)).toContain("test-search-caphe-trung")
    expect(body.meta?.didYouMean ?? null).toBeNull()
  })

  test("0 kết quả + q dài ≥ 3 → meta.didYouMean là tên quán gần nhất (pg_trgm)", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>(
      "/api/v1/places?bbox=0,0,0.01,0.01&q=" + encodeURIComponent("banh xeo ba duongg"),
    )
    expect(body.items).toEqual([])
    expect(body.meta?.totalResults).toBe(0)
    expect(body.meta?.didYouMean).toBe("Bánh xèo Bà Dưỡng")
  })

  test("0 kết quả nhưng q quá ngắn (< 3) → didYouMean null", async () => {
    const body = await getJson<ListJson<SearchPlaceJson>>("/api/v1/places?bbox=0,0,0.01,0.01&q=qx")
    expect(body.items).toEqual([])
    expect(body.meta?.didYouMean).toBeNull()
  })
})
