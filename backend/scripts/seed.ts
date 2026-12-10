/**
 * Seed idempotent tách biệt rõ 3 chế độ `SEED_MODE=dev | prod | test`:
 * - `prod` (hoặc `NODE_ENV=production` khi chưa đặt `SEED_MODE`):
 *   Chỉ thêm mới địa điểm chưa có và bổ sung các trường đang trống;
 *   TUYỆT ĐỐI KHÔNG ghi đè chỉnh sửa của Admin hay xoá địa điểm đang tồn tại trên Prod.
 *   Không tạo user/review/post ảo; tự động chạy `pickDailyPicks()` cho ngày hôm nay.
 * - `dev` (mặc định khi chạy local):
 *   Đồng bộ catalog F&B chuẩn (có ảnh thật & mức giá hợp lý), dọn bản ghi cũ,
 *   và nạp bộ Dev Fixtures (3 tài khoản mẫu đã xác thực + đánh giá + bài viết + bộ sưu tập + Daily Picks).
 * - `test` (hoặc `NODE_ENV=test`):
 *   Giữ nguyên hành vi seed catalog sạch phục vụ integration tests (`0` bài viết/user/review sẵn).
 */
import { join } from "node:path"
import { hashPassword } from "better-auth/crypto"
import type { PlaceCategory, PlaceStatus } from "@rendez/schema"
import type {
  PlaceCategory as PrismaPlaceCategory,
  PlaceMediaKind as PrismaPlaceMediaKind,
} from "../generated/prisma/enums"
import { prisma } from "../src/lib/prisma"
import { seedRichDemoData } from "./seed-rich-demo"

export type SeedMode = "dev" | "prod" | "test"

export function resolveSeedMode(rawEnv = process.env): SeedMode {
  const explicit = rawEnv.SEED_MODE?.trim().toLowerCase()
  if (explicit === "prod" || explicit === "production") return "prod"
  if (explicit === "dev" || explicit === "development") return "dev"
  if (explicit === "test") return "test"
  if (rawEnv.NODE_ENV === "production") return "prod"
  if (rawEnv.NODE_ENV === "test") return "test"
  return "dev"
}

interface ColdStartPlace {
  id: string
  name: string
  category: string
  district: string | null
  address: string | null
  lat: number | null
  lng: number | null
  phone: string | null
  openingHours: string | null
  description: string | null
  sources: string[]
  geoSource: string | null
  geoPrecision: string | null
  osmId: string | null
  image: string | null
  imageCredit?: string
  imageKind: string | null
  imageNote: string | null
  images: string[]
  venuePageUrl: string | null
  verified: boolean
  collectedAt: string | null
  tier: string | null
  status: string
  tags?: string[]
  vibes?: string[]
  /**
   * Giá trong dataset thô là CHUỖI VNĐ (`"1-100.000 ₫"`) chứ không phải số 1–3 —
   * `parsePriceLevel()` là nơi duy nhất chuyển đổi sang hợp đồng API.
   */
  priceLevel?: string | number | null
}

interface ColdStartDataset {
  meta: { count: number }
  places: ColdStartPlace[]
}

/**
 * Một dòng `places` dạng giá trị thuần (không phải input Prisma) — dùng để gom lô
 * `createMany`/`update` mà không phải dựng lại object cho từng place.
 */
interface PlaceRow {
  createdAt: Date
  name: string
  address: string
  city: string
  district: string | null
  category: PrismaPlaceCategory
  priceLevel: 1 | 2 | 3 | null
  lat: number | null
  lng: number | null
  status: PlaceStatus
  description: string | null
  phone: string | null
  openingHours: string | null
  geoSource: string | null
  geoPrecision: string | null
  venuePageUrl: string | null
  verified: boolean
  collectedAt: Date | null
  tier: string | null
  osmId: string | null
  imageKind: string | null
  imageNote: string | null
  publishedAt: Date | null
}

/**
 * Bảng ánh xạ danh mục F&B & Nightlife thuần tuý -> 6 nhóm chuẩn của frontend.
 * Khớp với `frontend/src/mocks/fixtures/cold-start-places.ts`.
 */
const CATEGORY_MAP: Record<string, PlaceCategory> = {
  restaurant: "restaurant",
  bakery: "bakery",
  dessert: "dessert",
  "street-food": "street-food",
  bar: "bar",
  cafe: "cafe",
  "bar-pub": "bar",
  "cho-dem": "street-food",
  "dac-san": "restaurant",
  "banh-mi": "bakery",
  "banh-ngot": "bakery",
  banh: "bakery",
  che: "dessert",
  "kem-bo": "dessert",
  "kem-trang-mieng": "dessert",
  "kem-trang-miem": "dessert",
  "sinh-to": "dessert",
  "tra-sua": "dessert",
  tau: "dessert",
  "an-vat": "street-food",
  "banh-trang-thit-heo": "street-food",
  "banh-xeo": "street-food",
  "banh-khoai": "street-food",
  "banh-beo": "street-food",
  "banh-cen": "street-food",
  "nem-lui": "street-food",
  "quan-an": "restaurant",
  "viet-nam": "restaurant",
  "hai-san": "restaurant",
  nhat: "restaurant",
  han: "restaurant",
  thai: "restaurant",
  trung: "restaurant",
  "an-do": "restaurant",
  y: "restaurant",
  com: "restaurant",
  pho: "restaurant",
  bun: "restaurant",
  "com-ga": "restaurant",
  "mi-quang": "restaurant",
  "bun-cha-ca": "restaurant",
  "bun-mam": "restaurant",
  "bun-mam-nem": "restaurant",
  "cao-lau": "restaurant",
  "hu-tieu": "restaurant",
  chao: "restaurant",
  nuong: "restaurant",
  lau: "restaurant",
  xoi: "restaurant",
  "goi-ca": "restaurant",
  chay: "restaurant",
  "quan-nhau": "restaurant",
  "music-box": "entertainment",
  entertainment: "entertainment",
}

const PRISMA_CATEGORY: Record<PlaceCategory, PrismaPlaceCategory> = {
  cafe: "cafe",
  restaurant: "restaurant",
  "street-food": "street_food",
  bakery: "bakery",
  dessert: "dessert",
  bar: "bar",
  entertainment: "entertainment",
}

const UNPUBLISHED_IDS = new Set(["ram-cuon-cai-di-hoa-6152681085"])

function isSuggestableName(name: string): boolean {
  const words = name
    .trim()
    .split(/\s+/u)
    .filter((word) => /[\p{L}]{2,}/u.test(word))
  return words.length >= 2 && name.length >= 8 && !/[&/|]/u.test(name)
}

function pickUnpublishedIds(places: ColdStartPlace[]): Set<string> {
  const fromMock = places.filter((place) => UNPUBLISHED_IDS.has(place.id))
  if (fromMock.length > 0) return new Set(fromMock.map((place) => place.id))

  const usable = places.filter((place) => isSuggestableName(place.name))
  const chosen = usable.at(-1) ?? places.at(-1)
  if (!chosen) return new Set()
  console.info(`[seed] Dataset không chứa id chưa duyệt của mock — dùng place: ${chosen.id}`)
  return new Set([chosen.id])
}

const PUBLISHED_AT = new Date("2026-11-09T08:00:00+07:00")

function hashId(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 1_000_003
  return hash
}

function publishedAtFor(id: string): Date {
  const daysAgo = hashId(id) % 90
  return new Date(PUBLISHED_AT.getTime() - daysAgo * 24 * 60 * 60 * 1_000)
}

/** Ngưỡng giá VNĐ → mức 1–3 (khớp cách người dùng đọc menu: <100k, <200k, cao hơn). */
const PRICE_TIER_MAX_VND: readonly [1 | 2 | 3, number][] = [
  [1, 100_000],
  [2, 200_000],
]

/**
 * chuỗi giá VNĐ của dataset thô → mức 1–3 của hợp đồng API.
 *
 * Dataset chứa dạng dải `"1-100.000 ₫"` (số đầu là chỉ số mức giá của nguồn, không
 * phải số tiền) nên chỉ các số tiền ≥ 10.000 ₫ mới được coi là mốc giá. Chuỗi
 * không có mốc giá nào đọc được → `null`, KHÔNG đoán bừa.
 */
export function parsePriceLevel(raw: unknown): 1 | 2 | 3 | null {
  if (raw === 1 || raw === 2 || raw === 3) return raw
  if (typeof raw !== "string") return null

  const text = raw.replace(/\s+/gu, " ").trim()
  if (!text) return null

  if (text === "1" || text === "2" || text === "3") return Number(text) as 1 | 2 | 3

  const symbols = /^[₫$]{1,3}$/u.exec(text)
  if (symbols) return symbols[0].length as 1 | 2 | 3

  const amounts: number[] = []
  for (const match of text.matchAll(/(\d+(?:[.,]\d{3})*)\s*([kK])?/gu)) {
    const digits = (match[1] ?? "").replace(/[.,]/gu, "")
    if (!digits) continue
    const amount = Number(digits) * (match[2] ? 1_000 : 1)
    if (Number.isFinite(amount) && amount >= 10_000) amounts.push(amount)
  }
  if (amounts.length === 0) return null

  const maxVnd = Math.max(...amounts)
  for (const [level, ceiling] of PRICE_TIER_MAX_VND) {
    if (maxVnd <= ceiling) return level
  }
  return 3
}

export function priceLevelFor(raw: unknown, mode: SeedMode): 1 | 2 | 3 | null {
  const parsed = parsePriceLevel(
    raw && typeof raw === "object" && "priceLevel" in raw
      ? (raw as { priceLevel: unknown }).priceLevel
      : undefined,
  )
  if (parsed !== null) return parsed
  // Test fixtures cần một mức giá để kiểm bộ lọc; dataset thật không được đoán.
  return mode === "test" ? 1 : null
}

const SEED_BASE_AT = new Date("2026-11-09T00:00:00+07:00")

function seedRank(place: ColdStartPlace): number {
  if (place.image || (place.images?.length ?? 0) > 0) return 0
  return place.tier === "osm" ? 2 : 1
}

const PLACES_PATH = join(import.meta.dir, "../data/places.json")

function toStatus(raw: string): PlaceStatus {
  return raw === "open" || raw === "closed" ? raw : "unknown"
}

/** Gộp `tags` + `vibes`, trim và khử trùng theo tên đã trim (khoá của bảng `tags`). */
function mergeTags(tags: string[], vibes: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of [...tags, ...vibes]) {
    const tag = raw.trim()
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    out.push(tag)
  }
  return out
}

function uniqueNames(values: readonly (string | null | undefined)[]): string[] {
  return [...new Set(values.map((value) => value?.trim() ?? "").filter(Boolean))]
}

/** Chia lô để giữ câu lệnh dưới giới hạn tham số của Postgres (65.535). */
function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    out.push(items.slice(index, index + size))
  }
  return out
}

const WRITE_CHUNK = 2_000
const CONCURRENT_UPDATES = 25

/**
 * Nạp sẵn id cho mọi tag/source của dataset bằng 2 câu lệnh cho mỗi bảng thay vì
 * `upsert` tuần tự cho từng place (~512 × N round-trip + 1 transaction mỗi lần).
 */
async function loadTagIds(names: readonly string[]): Promise<Map<string, string>> {
  if (names.length === 0) return new Map()
  await prisma.tag.createMany({
    data: names.map((name) => ({ name })),
    skipDuplicates: true,
  })
  const rows = await prisma.tag.findMany({
    where: { name: { in: [...names] } },
    select: { id: true, name: true },
  })
  return new Map(rows.map((row) => [row.name, row.id]))
}

async function loadSourceIds(names: readonly string[]): Promise<Map<string, string>> {
  if (names.length === 0) return new Map()
  await prisma.source.createMany({
    data: names.map((name) => ({ name })),
    skipDuplicates: true,
  })
  const rows = await prisma.source.findMany({
    where: { name: { in: [...names] } },
    select: { id: true, name: true },
  })
  return new Map(rows.map((row) => [row.name, row.id]))
}

/** So sánh `Date` theo mốc thời gian, còn lại so sánh tham chiếu — đủ để phát hiện no-op. */
function sameValue(current: unknown, next: unknown): boolean {
  if (current instanceof Date || next instanceof Date) {
    return (
      (current instanceof Date ? current.getTime() : null) ===
      (next instanceof Date ? next.getTime() : null)
    )
  }
  return current === next
}

type PlaceUpdateData = Parameters<typeof prisma.place.update>[0]["data"]

function isNoopUpdate(existing: object, data: PlaceUpdateData): boolean {
  return Object.entries(data).every(([key, value]) =>
    sameValue((existing as Record<string, unknown>)[key], value),
  )
}

async function runInChunks<T>(
  items: readonly T[],
  size: number,
  run: (batch: T[]) => Promise<unknown>,
): Promise<void> {
  for (const batch of chunk(items, size)) await run(batch)
}

function toDate(value: string | null): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const DEV_USERS = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    name: "Quản trị Rendez",
    handle: "rendez_admin",
    email: "admin@rendez.local",
    role: "admin" as const,
    bio: "Điều phối dữ liệu địa điểm & kiểm duyệt cộng đồng Đà Nẵng.",
    location: "Hải Châu, Đà Nẵng",
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    name: "Minh Anh",
    handle: "minhanh_dn",
    email: "minhanh@rendez.local",
    role: "user" as const,
    bio: "Thích cà phê sân vườn yên tĩnh & mì Quảng buổi sáng.",
    location: "Sơn Trà, Đà Nẵng",
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    name: "Quang Huy",
    handle: "quanghuy_food",
    email: "quanghuy@rendez.local",
    role: "user" as const,
    bio: "Săn quán ăn vặt kiệt nhỏ và hải sản bình dân.",
    location: "Thanh Khê, Đà Nẵng",
  },
]

async function seedDevFixtures(
  places: ColdStartPlace[],
  unpublishedIds: Set<string>,
): Promise<void> {
  const devPasswordHash = await hashPassword("rendezdev123")

  for (const u of DEV_USERS) {
    const existing = await prisma.user.findUnique({
      where: { email: u.email },
      select: { id: true },
    })
    if (!existing) {
      await prisma.user.create({
        data: {
          id: u.id,
          name: u.name,
          handle: u.handle,
          email: u.email,
          emailVerified: true,
          role: u.role,
          bio: u.bio,
          location: u.location,
        },
      })
      await prisma.account.create({
        data: {
          userId: u.id,
          accountId: u.id,
          providerId: "credential",
          password: devPasswordHash,
        },
      })
    }
  }

  const publishedImagePlaces = places.filter(
    (p) => !unpublishedIds.has(p.id) && (Boolean(p.image) || (p.images?.length ?? 0) > 0),
  )

  const sampleReviews = [
    {
      tier: "must_try" as const,
      recommendedDishes: ["Món đặc sản quán", "Nước ép tươi"],
      content: "Không gian thoáng, lên món nhanh, hương vị đúng chuẩn bản địa Đà Nẵng.",
    },
    {
      tier: "good" as const,
      recommendedDishes: ["Combo 2 người"],
      content: "Quán sạch sẽ, nhân viên nhiệt tình, cuối tuần hơi đông nhưng đáng thử.",
    },
    {
      tier: "must_try" as const,
      recommendedDishes: ["Món tủ của quán"],
      content: "Vị rất vừa miệng, giá hợp lý, nhóm mình đi 4 người ai cũng khen.",
    },
  ]

  // Seed đánh giá mẫu cho top 6 quán có ảnh thật (chỉ thêm khi cặp user-place chưa có)
  for (const [idx, place] of publishedImagePlaces.slice(0, 6).entries()) {
    const reviewerA = DEV_USERS[(idx % 2) + 1]!
    const reviewerB = DEV_USERS[((idx + 1) % 2) + 1]!
    const reviewA = sampleReviews[idx % sampleReviews.length]!
    const reviewB = sampleReviews[(idx + 1) % sampleReviews.length]!

    for (const [author, rev] of [
      [reviewerA, reviewA],
      [reviewerB, reviewB],
    ] as const) {
      await prisma.review.upsert({
        where: { placeId_authorId: { placeId: place.id, authorId: author.id } },
        create: {
          placeId: place.id,
          authorId: author.id,
          tier: rev.tier,
          recommendedDishes: [...rev.recommendedDishes],
          content: rev.content,
        },
        update: {},
      })
    }
  }

  // Chỉ tạo bài viết & bộ sưu tập mẫu khi bảng còn trống (tránh nhân bản khi chạy lại)
  const existingPostCount = await prisma.post.count()
  if (existingPostCount === 0 && publishedImagePlaces.length >= 3) {
    const postSpecs = [
      {
        authorId: DEV_USERS[1]!.id,
        place: publishedImagePlaces[0]!,
        caption: `Cuối tuần ghé ${publishedImagePlaces[0]!.name}, không gian dễ chịu và phục vụ rất chu đáo.`,
      },
      {
        authorId: DEV_USERS[2]!.id,
        place: publishedImagePlaces[1]!,
        caption: `Trưa nay ăn ở ${publishedImagePlaces[1]!.name} — đậm đà đúng chất miền Trung, gọi thêm trà đá là chuẩn bài.`,
      },
      {
        authorId: DEV_USERS[1]!.id,
        place: publishedImagePlaces[2]!,
        caption: `Lưu lại toạ độ ${publishedImagePlaces[2]!.name} để lần sau rủ cả nhóm ghé tiếp.`,
      },
    ]
    for (const spec of postSpecs) {
      await prisma.post.create({
        data: {
          authorId: spec.authorId,
          placeId: spec.place.id,
          caption: spec.caption,
        },
      })
    }
  }

  const existingCollectionCount = await prisma.collection.count()
  if (existingCollectionCount === 0 && publishedImagePlaces.length >= 4) {
    const col = await prisma.collection.create({
      data: {
        ownerId: DEV_USERS[1]!.id,
        name: "Quán ruột cuối tuần ở Đà Nẵng",
        description: "Tổng hợp các quán cà phê và ăn uống đã đi thực tế, toạ độ chuẩn.",
        isPrivate: false,
      },
    })
    for (const [position, place] of publishedImagePlaces.slice(0, 4).entries()) {
      await prisma.collectionPlace.create({
        data: { collectionId: col.id, placeId: place.id, position },
      })
    }
  }

  console.info("[seed] Đã đồng bộ Dev Fixtures (3 user mẫu, reviews, posts, collection).")

  await seedRichDemoData(
    places.map((p) => ({
      id: p.id,
      name: p.name,
      category: CATEGORY_MAP[p.category] ?? "restaurant",
      district: p.district,
      image: p.image,
      images: p.images,
    })),
    devPasswordHash,
    DEV_USERS.map((u) => u.id),
  )
}

const CITY_LANDMARKS = [
  {
    slug: "cau-rong",
    name: "Cầu Rồng",
    district: "Hải Châu",
    lat: 16.0611,
    lng: 108.2275,
    sortOrder: 1,
  },
  {
    slug: "cau-song-han",
    name: "Cầu Sông Hàn",
    district: "Hải Châu",
    lat: 16.0721,
    lng: 108.227,
    sortOrder: 2,
  },
  {
    slug: "tuong-dai-me-nhu",
    name: "Tượng đài Mẹ Nhu",
    district: "Thanh Khê",
    lat: 16.0672,
    lng: 108.1873,
    sortOrder: 3,
  },
  {
    slug: "bai-bien-my-khe",
    name: "Bãi biển Mỹ Khê",
    district: "Sơn Trà",
    lat: 16.0598,
    lng: 108.2467,
    sortOrder: 4,
  },
  {
    slug: "cho-han",
    name: "Chợ Hàn",
    district: "Hải Châu",
    lat: 16.0686,
    lng: 108.2244,
    sortOrder: 5,
  },
  {
    slug: "cau-tran-thi-ly",
    name: "Cầu Trần Thị Lý",
    district: "Hải Châu",
    lat: 16.0497,
    lng: 108.2294,
    sortOrder: 6,
  },
  {
    slug: "san-bay-da-nang",
    name: "Sân bay Quốc tế Đà Nẵng",
    district: "Hải Châu",
    lat: 16.0439,
    lng: 108.1994,
    sortOrder: 7,
  },
  {
    slug: "cong-vien-bien-dong",
    name: "Công viên Biển Đông",
    district: "Sơn Trà",
    lat: 16.0695,
    lng: 108.2454,
    sortOrder: 8,
  },
] as const

async function seedCityLandmarks() {
  for (const lm of CITY_LANDMARKS) {
    await prisma.cityLandmark.upsert({
      where: { slug: lm.slug },
      update: {
        name: lm.name,
        district: lm.district,
        lat: lm.lat,
        lng: lm.lng,
        sortOrder: lm.sortOrder,
      },
      create: lm,
    })
  }
}

async function main(): Promise<void> {
  const mode = resolveSeedMode()
  console.info(`[seed] Chế độ đang chạy: SEED_MODE=${mode}`)

  const file = Bun.file(PLACES_PATH)
  if (!(await file.exists())) {
    throw new Error(`Không tìm thấy dataset chuẩn: ${PLACES_PATH}`)
  }

  const dataset = (await file.json()) as ColdStartDataset
  console.info(`[seed] Đọc ${dataset.places.length} place từ ${PLACES_PATH}`)

  const unknown = [...new Set(dataset.places.map((place) => place.category))].filter(
    (category) => !(category in CATEGORY_MAP),
  )
  if (unknown.length > 0) {
    throw new Error(
      `[seed] Nhãn chưa map trong CATEGORY_MAP: ${unknown.join(", ")} — sửa seed.ts hoặc build-corpus (L-019)`,
    )
  }

  const places = [...dataset.places].sort((a, b) => seedRank(a) - seedRank(b))
  const datasetIds = places.map((place) => place.id)
  const imagesInDataset = new Set<string>()
  // Trong Production KHÔNG ẩn bất kỳ quán thật nào.
  const unpublishedIds = mode === "prod" ? new Set<string>() : pickUnpublishedIds(places)

  // Dựng toàn bộ giá trị trong RAM trước, rồi ghi theo lô: 512 place × ~9 round-trip
  // tuần tự trước đây là nguyên nhân seed mất > 30 s (timeout của `resilience.test.ts`).
  const prepared = places.map((raw, position) => {
    const mappedCategory = CATEGORY_MAP[raw.category] ?? "restaurant"
    const data: PlaceRow = {
      createdAt: new Date(SEED_BASE_AT.getTime() - position * 1_000),
      name: raw.name,
      address: raw.address ?? raw.district ?? "Đà Nẵng",
      city: "Đà Nẵng",
      district: raw.district,
      category: PRISMA_CATEGORY[mappedCategory],
      priceLevel: priceLevelFor(raw, mode),
      lat: raw.lat,
      lng: raw.lng,
      status: toStatus(raw.status),
      description: raw.description,
      phone: raw.phone,
      openingHours: raw.openingHours,
      geoSource: raw.geoSource,
      geoPrecision: raw.geoPrecision,
      venuePageUrl: raw.venuePageUrl,
      verified: raw.verified,
      collectedAt: toDate(raw.collectedAt),
      tier: raw.tier,
      osmId: raw.osmId,
      imageKind: raw.imageKind,
      imageNote: raw.imageNote,
      publishedAt: unpublishedIds.has(raw.id) ? null : publishedAtFor(raw.id),
    }

    const paths = (raw.images?.length ?? 0) > 0 ? raw.images : raw.image ? [raw.image] : []
    const mediaKind: PrismaPlaceMediaKind =
      raw.imageKind === "dish_real" || raw.imageKind === "menu_price" ? raw.imageKind : "venue"
    const images = paths.map((path, imagePosition) => {
      const url = `/data/cold-start/${path}`
      const key = `${raw.id}\u0000${url}`
      imagesInDataset.add(key)
      return {
        placeId: raw.id,
        url,
        position: imagePosition,
        kind: mediaKind,
        credit: raw.imageCredit ?? null,
      }
    })

    return {
      raw,
      data,
      mergedTags: mergeTags(raw.tags ?? [], raw.vibes ?? []),
      sources: uniqueNames(raw.sources ?? []),
      images,
    }
  })

  const tagIds = await loadTagIds(uniqueNames(prepared.flatMap((row) => row.mergedTags)))
  const sourceIds = await loadSourceIds(uniqueNames(prepared.flatMap((row) => row.sources)))

  const existingPlaces = new Map(
    (
      await prisma.place.findMany({
        where: { id: { in: datasetIds } },
        select: {
          id: true,
          description: true,
          phone: true,
          openingHours: true,
          lat: true,
          lng: true,
          district: true,
          priceLevel: true,
          geoSource: true,
          geoPrecision: true,
          osmId: true,
          tier: true,
          collectedAt: true,
          imageKind: true,
          imageNote: true,
          _count: { select: { placeTags: true } },
        },
      })
    ).map((place) => [place.id, place]),
  )

  const existingImages = new Map(
    (
      await prisma.placeImage.findMany({
        where: { placeId: { in: datasetIds } },
        select: { id: true, placeId: true, url: true, position: true, kind: true, credit: true },
      })
    ).map((image) => [`${image.placeId}\u0000${image.url}`, image]),
  )

  const toCreate = prepared.filter((row) => !existingPlaces.has(row.raw.id))
  const toUpdate = prepared.filter((row) => existingPlaces.has(row.raw.id))

  if (toCreate.length > 0) {
    await prisma.place.createMany({
      data: toCreate.map((row) => ({ id: row.raw.id, ...row.data })),
      skipDuplicates: true,
    })
  }

  const placeUpdates = toUpdate
    .map((row) => {
      const existing = existingPlaces.get(row.raw.id)!
      if (mode !== "prod") {
        return { id: row.raw.id, data: { ...row.data } as PlaceUpdateData, existing }
      }
      // Production: An toàn tuyệt đối (Non-destructive). Chỉ cập nhật metadata nguồn
      // và vá các trường đang TRỐNG — không ghi đè dữ liệu Admin đã biên tập.
      const data: PlaceUpdateData = {
        geoSource: row.data.geoSource,
        geoPrecision: row.data.geoPrecision,
        osmId: row.data.osmId,
        tier: row.data.tier,
        collectedAt: row.data.collectedAt,
        imageKind: row.data.imageKind,
        imageNote: row.data.imageNote,
        description: existing.description ?? row.data.description,
        phone: existing.phone ?? row.data.phone,
        openingHours: existing.openingHours ?? row.data.openingHours,
        lat: existing.lat ?? row.data.lat,
        lng: existing.lng ?? row.data.lng,
        district: existing.district ?? row.data.district,
        priceLevel: existing.priceLevel ?? row.data.priceLevel,
      }
      return { id: row.raw.id, data, existing }
    })
    .filter((update) => !isNoopUpdate(update.existing, update.data))

  await runInChunks(placeUpdates, CONCURRENT_UPDATES, (batch) =>
    Promise.all(
      batch.map((update) => prisma.place.update({ where: { id: update.id }, data: update.data })),
    ),
  )

  // place_tags: dev/test đồng bộ lại toàn bộ; prod chỉ điền khi đang rỗng (không phá tag Admin thêm).
  const tagTargets =
    mode === "prod"
      ? prepared.filter(
          (row) =>
            !existingPlaces.has(row.raw.id) ||
            ((existingPlaces.get(row.raw.id)!._count.placeTags ?? 0) === 0 &&
              row.mergedTags.length > 0),
        )
      : prepared
  const existingTagTargets = tagTargets.filter((row) => existingPlaces.has(row.raw.id))
  for (const batch of chunk(
    existingTagTargets.map((row) => row.raw.id),
    WRITE_CHUNK,
  )) {
    await prisma.placeTag.deleteMany({ where: { placeId: { in: batch } } })
  }
  const placeTagRows = tagTargets.flatMap((row) =>
    row.mergedTags.flatMap((name, position) => {
      const tagId = tagIds.get(name)
      return tagId ? [{ placeId: row.raw.id, tagId, position }] : []
    }),
  )
  await runInChunks(placeTagRows, WRITE_CHUNK, (batch) =>
    prisma.placeTag.createMany({ data: batch, skipDuplicates: true }),
  )

  const sourceTargets = prepared.filter((row) => row.sources.length > 0)
  // Xoá cho MỌI place đã tồn tại (không chỉ place còn source) để place vừa mất hết
  // source trong dataset không giữ lại `place_sources` cũ.
  for (const batch of chunk([...existingPlaces.keys()], WRITE_CHUNK)) {
    await prisma.placeSource.deleteMany({ where: { placeId: { in: batch } } })
  }
  const placeSourceRows = sourceTargets.flatMap((row) =>
    row.sources.flatMap((name) => {
      const sourceId = sourceIds.get(name)
      return sourceId ? [{ placeId: row.raw.id, sourceId }] : []
    }),
  )
  await runInChunks(placeSourceRows, WRITE_CHUNK, (batch) =>
    prisma.placeSource.createMany({ data: batch, skipDuplicates: true }),
  )

  const imageRows = prepared.flatMap((row) => row.images)
  const newImages = imageRows.filter(
    (image) => !existingImages.has(`${image.placeId}\u0000${image.url}`),
  )
  await runInChunks(newImages, WRITE_CHUNK, (batch) =>
    prisma.placeImage.createMany({ data: batch }),
  )
  const changedImages = imageRows.filter((image) => {
    const existing = existingImages.get(`${image.placeId}\u0000${image.url}`)
    return (
      existing !== undefined &&
      (existing.position !== image.position ||
        existing.kind !== image.kind ||
        existing.credit !== image.credit)
    )
  })
  await runInChunks(changedImages, CONCURRENT_UPDATES, (batch) =>
    Promise.all(
      batch.map((image) =>
        prisma.placeImage.update({
          where: { id: existingImages.get(`${image.placeId}\u0000${image.url}`)!.id },
          data: { position: image.position, kind: image.kind, credit: image.credit },
        }),
      ),
    ),
  )
  const images = newImages.length

  // CHỈ dọn dẹp bản ghi ngoài dataset khi ở chế độ dev/test; Production tuyệt đối giữ nguyên mọi place do Admin/User tạo.
  if (mode !== "prod") {
    await prisma.dailyPick.deleteMany({
      where: { placeId: { notIn: datasetIds } },
    })
    await prisma.placeEmbedding.deleteMany({
      where: { placeId: { notIn: datasetIds } },
    })
    await prisma.affinityCache.deleteMany({
      where: { placeId: { notIn: datasetIds } },
    })
    await prisma.interactionEvent.updateMany({
      where: { placeId: { notIn: datasetIds } },
      data: { placeId: null },
    })

    const stale = await prisma.place.deleteMany({
      where: { id: { notIn: datasetIds } },
    })
    if (stale.count > 0) {
      console.info(`[seed] Dọn ${stale.count} place cũ không còn trong dataset.`)
    }
  }

  // Ảnh không còn trong dataset phải dọn để seed vẫn idempotent khi đổi/ bỏ ảnh.
  // Chỉ dev/test: Production giữ nguyên ảnh Admin đã tải lên.
  if (mode !== "prod") {
    const staleImages = [...existingImages.values()].filter(
      (image) => !imagesInDataset.has(`${image.placeId}\u0000${image.url}`),
    )
    await runInChunks(
      staleImages.map((image) => image.id),
      WRITE_CHUNK,
      (batch) => prisma.placeImage.deleteMany({ where: { id: { in: batch } } }),
    )
  }

  await seedCityLandmarks()

  if (mode === "dev") {
    await seedDevFixtures(places, unpublishedIds)
  }

  const placeCount = await prisma.place.count()
  const imageCount = await prisma.placeImage.count()
  console.info(`[seed] Xong: ${placeCount} place, ${imageCount} ảnh (thêm mới ${images}).`)

  const seedAdminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase()
  if (seedAdminEmail) {
    const promoted = await prisma.user.updateMany({
      where: { email: seedAdminEmail, deletedAt: null },
      data: { role: "admin" },
    })
    console.info(
      `[seed] SEED_ADMIN_EMAIL=${seedAdminEmail}: cập nhật ${promoted.count} tài khoản thành admin.`,
    )
  }
}

if (import.meta.main) {
  try {
    await main()
  } catch (error) {
    console.error("[seed] Thất bại:", error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}
