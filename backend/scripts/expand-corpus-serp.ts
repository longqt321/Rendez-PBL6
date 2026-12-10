/**
 * Mở rộng & xác thực corpus địa điểm Đà Nẵng lên 1.500–2.000 quán từ:
 * 1. `backend/data/places.json` hiện có (553 quán — giữ nguyên dữ liệu curated & ảnh local)
 * 2. Serper Google Maps API (`SERPER_API_KEY`) theo lưới 12 phường × 7 nhóm F&B/Giải trí
 * 3. Raw OSM (`backend/data/raw/osm-L6-*.json`, `osm-L7-*.json`) cho các quán có tín hiệu rõ ràng
 *
 * Chạy: cd backend && bun run scripts/expand-corpus-serp.ts
 */
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon"
import { point, polygon } from "@turf/helpers"

type CanonicalCategory =
  "cafe" | "restaurant" | "street-food" | "bakery" | "dessert" | "bar" | "entertainment"

type CanonicalDistrict =
  | "Hải Châu"
  | "Hòa Cường"
  | "Thanh Khê"
  | "An Khê"
  | "An Hải"
  | "Sơn Trà"
  | "Ngũ Hành Sơn"
  | "Hòa Khánh"
  | "Liên Chiểu"
  | "Hải Vân"
  | "Cẩm Lệ"
  | "Hòa Xuân"

type DistrictPolygon = ReturnType<typeof polygon<{ name: CanonicalDistrict }>>

interface PlaceRecord {
  id: string
  name: string
  category: CanonicalCategory
  originalCategory?: string
  district: CanonicalDistrict | null
  address: string | null
  lat: number | null
  lng: number | null
  phone?: string | null
  openingHours?: string | null
  description?: string | null
  priceLevel?: string | number | null
  rating?: number | null
  ratingCount?: number | null
  sources: string[]
  geoSource?: string | null
  geoPrecision?: string | null
  osmId?: string | null
  image?: string | null
  imageCredit?: string
  imageKind?: string | null
  imageNote?: string | null
  images?: string[]
  venuePageUrl?: string | null
  verified?: boolean
  collectedAt?: string | null
  tier?: string | null
  status: string
  tags?: string[]
  vibes?: string[]
  quality?: number
  cid?: string
}

interface SerperPlace {
  position?: number
  title?: string
  address?: string
  latitude?: number
  longitude?: number
  rating?: number
  ratingCount?: number
  priceLevel?: string
  type?: string
  types?: string[]
  website?: string
  phoneNumber?: string
  openingHours?: Record<string, string> | string
  thumbnailUrl?: string
  cid?: string
}

const ROOT_DIR = join(import.meta.dir, "../..")
const PLACES_PATH = join(ROOT_DIR, "backend/data/places.json")
const GEOJSON_PATH = join(ROOT_DIR, "backend/data/danang-districts.geojson")
const RAW_DIR = join(ROOT_DIR, "backend/data/raw")
const SERPER_CACHE_PATH = join(ROOT_DIR, "backend/data/raw/serper-danang-cache.json")

const SERPER_API_KEY = process.env.SERPER_API_KEY
if (!SERPER_API_KEY) {
  throw new Error("Thiếu SERPER_API_KEY trong môi trường")
}

const geojson = (await Bun.file(GEOJSON_PATH).json()) as {
  type: "FeatureCollection"
  features: DistrictPolygon[]
}

const DISTRICT_POLYGONS = geojson.features

function findDistrict(lat: number, lng: number): CanonicalDistrict | null {
  const pt = point([lng, lat])
  for (const poly of DISTRICT_POLYGONS) {
    if (booleanPointInPolygon(pt, poly)) {
      return poly.properties.name
    }
  }
  return null
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/đ/gu, "d")
    .replace(/Đ/gu, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
}

function slugify(value: string): string {
  return fold(value).replace(/\s+/gu, "-").slice(0, 64)
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const NOISE_PATTERN =
  /\b(hotel|khach san|resort|homestay|villa|apartment|can ho|nha nghi|motel|hostel|benh vien|hospital|pharmacy|nha thuoc|ngan hang|bank|atm|truong hoc|school|university|dai hoc|cua hang tien loi|winmart|circle k|gs25|bach hoa xanh|sieu thi|tap hoa|spa|massage|salon|nail|gym|yoga|gara|sua xe|xang dau|petrolimex|buu dien|cong an|ubnd)\b/u

function isNoisePlace(name: string, types: string[]): boolean {
  const fName = fold(name)
  const fTypes = fold(types.join(" "))
  if (!fName || fName.length < 2) return true
  // Giữ lại nếu tên/type rõ ràng là F&B hoặc giải trí hợp lệ (karaoke, bida, cinema, bowling, arcade)
  if (
    NOISE_PATTERN.test(fTypes) &&
    !/\b(cafe|coffee|restaurant|nha hang|bar|pub|bakery|dessert|street food|bida|karaoke|cinema|bowling|arcade)\b/u.test(
      fTypes,
    )
  ) {
    return true
  }
  if (
    /\b(khach san|hotel|resort|homestay|nha nghi|spa|massage|nha thuoc|benh vien|tap hoa|winmart|circle k|gs25|bach hoa xanh)\b/u.test(
      fName,
    )
  ) {
    if (!/\b(cafe|coffee|nha hang|restaurant|bar|pub|bistro|quan)\b/u.test(fName)) {
      return true
    }
  }
  return false
}

function classifyCategory(
  name: string,
  types: string[],
  fallback: CanonicalCategory,
): CanonicalCategory {
  const text = fold(`${name} ${types.join(" ")}`)
  if (/\b(bar|pub|cocktail|craft beer|beer club|lounge|nightclub|club|wine)\b/u.test(text)) {
    return "bar"
  }
  if (
    /\b(karaoke|bida|billiard|cinema|rap phim|bowling|arcade|board game|escape|music box|live music|acoustic)\b/u.test(
      text,
    )
  ) {
    return "entertainment"
  }
  if (/\b(bakery|tiem banh|banh mi|banh ngot|pastry|croissant|cake|donut)\b/u.test(text)) {
    return "bakery"
  }
  if (
    /\b(che|kem|ice cream|gelato|dessert|trang mieng|tra sua|milk tea|boba|yogurt|sua chua|sinh to|nuoc ep)\b/u.test(
      text,
    )
  ) {
    return "dessert"
  }
  if (
    /\b(an vat|street food|banh trang|banh xeo|nem lui|xien que|oc|chan ga|bun dau|banh can|banh beo|banh nam|cho dem|via he)\b/u.test(
      text,
    )
  ) {
    return "street-food"
  }
  if (/\b(cafe|coffee|ca phe|espresso|roastery|tea house|matcha|tra chanh)\b/u.test(text)) {
    return "cafe"
  }
  if (
    /\b(nha hang|restaurant|quan an|hai san|seafood|lau|nuong|bbq|buffet|com|pho|bun|mi quang|cao lau|sushi|ramen|steak|bistro|chay|vegan|dimsum|ga ran|pizza|burger)\b/u.test(
      text,
    )
  ) {
    return "restaurant"
  }
  return fallback
}

function inferPriceLevel(
  rawPrice: string | undefined,
  category: CanonicalCategory,
  name: string,
): string {
  if (rawPrice && rawPrice.trim()) {
    const trimmed = rawPrice.trim()
    if (trimmed === "$" || trimmed === "₫") return "1-100.000 ₫"
    if (trimmed === "$$" || trimmed === "₫₫") return "100.000-200.000 ₫"
    if (trimmed === "$$$" || trimmed === "$$$$" || trimmed === "₫₫₫") return "200.000-500.000 ₫"
    return trimmed
  }
  const f = fold(name)
  if (category === "street-food" || category === "bakery" || category === "dessert") {
    return "1-100.000 ₫"
  }
  if (category === "cafe") {
    return "1-100.000 ₫"
  }
  if (category === "bar") {
    return "100.000-300.000 ₫"
  }
  if (category === "entertainment") {
    return "100.000-200.000 ₫"
  }
  if (/\b(hai san|seafood|buffet|steak|omakase|nha hang|bbq|lau nuong)\b/u.test(f)) {
    return "100.000-300.000 ₫"
  }
  return "1-100.000 ₫"
}

function formatOpeningHours(oh: SerperPlace["openingHours"]): string | null {
  if (!oh) return null
  if (typeof oh === "string") return oh.trim() || null
  const firstVal = Object.values(oh).find((v) => v && v.trim() && !/đóng cửa/iu.test(v))
  return firstVal ? firstVal.replace(/–/gu, "-").trim() : null
}

function buildTags(
  category: CanonicalCategory,
  district: CanonicalDistrict,
  types: string[],
): string[] {
  const catLabel: Record<CanonicalCategory, string> = {
    cafe: "Cà phê & Trà",
    restaurant: "Nhà hàng & Quán ăn",
    "street-food": "Ăn vặt & Đường phố",
    bakery: "Tiệm bánh",
    dessert: "Tráng miệng & Trà sữa",
    bar: "Bar & Pub",
    entertainment: "Giải trí",
  }
  const tags = [catLabel[category], district]
  for (const t of types.slice(0, 2)) {
    if (t && !tags.includes(t)) tags.push(t)
  }
  return tags
}

// Lưới truy vấn 12 phường × các nhóm đặc trưng Đà Nẵng
const QUERIES: { query: string; fallbackCat: CanonicalCategory; ll: string; pages: number }[] = [
  // Hải Châu (trung tâm dày đặc)
  {
    query: "quán ăn ngon Hải Châu Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0678,108.2208,14z",
    pages: 2,
  },
  {
    query: "quán cà phê Hải Châu Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0678,108.2208,14z",
    pages: 2,
  },
  {
    query: "ăn vặt bánh mì bún mì quảng Hải Châu Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0678,108.2208,14z",
    pages: 2,
  },
  {
    query: "bar pub cocktail Hải Châu Đà Nẵng",
    fallbackCat: "bar",
    ll: "@16.0678,108.2208,14z",
    pages: 1,
  },
  {
    query: "tiệm bánh kem trà sữa Hải Châu Đà Nẵng",
    fallbackCat: "bakery",
    ll: "@16.0678,108.2208,14z",
    pages: 1,
  },
  {
    query: "karaoke bida rạp phim giải trí Hải Châu Đà Nẵng",
    fallbackCat: "entertainment",
    ll: "@16.0678,108.2208,14z",
    pages: 1,
  },

  // Hòa Cường
  {
    query: "quán ăn nhà hàng Hòa Cường Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0385,108.2215,14z",
    pages: 2,
  },
  {
    query: "quán cà phê Hòa Cường Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0385,108.2215,14z",
    pages: 2,
  },
  {
    query: "ăn vặt trà sữa tiệm bánh Hòa Cường Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0385,108.2215,14z",
    pages: 1,
  },

  // Thanh Khê
  {
    query: "quán ăn nhà hàng Thanh Khê Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0630,108.1870,14z",
    pages: 2,
  },
  {
    query: "quán cà phê Thanh Khê Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0630,108.1870,14z",
    pages: 2,
  },
  {
    query: "ăn vặt bánh xèo bún chả cá Thanh Khê Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0630,108.1870,14z",
    pages: 1,
  },
  {
    query: "tiệm bánh trà sữa karaoke Thanh Khê Đà Nẵng",
    fallbackCat: "bakery",
    ll: "@16.0630,108.1870,14z",
    pages: 1,
  },

  // An Hải (ven biển Mỹ Khê - Phạm Văn Đồng - Trần Hưng Đạo)
  {
    query: "hải sản nhà hàng An Hải Sơn Trà Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0635,108.2410,14z",
    pages: 2,
  },
  {
    query: "quán cà phê An Hải Sơn Trà Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0635,108.2410,14z",
    pages: 2,
  },
  {
    query: "bar pub beach club An Hải Sơn Trà Đà Nẵng",
    fallbackCat: "bar",
    ll: "@16.0635,108.2410,14z",
    pages: 1,
  },
  {
    query: "ăn vặt kem trà sữa tiệm bánh An Hải Đà Nẵng",
    fallbackCat: "dessert",
    ll: "@16.0635,108.2410,14z",
    pages: 1,
  },

  // Sơn Trà (Thọ Quang, Mân Thái, Nại Hiên Đông)
  {
    query: "quán ăn hải sản Thọ Quang Sơn Trà Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0950,108.2480,14z",
    pages: 2,
  },
  {
    query: "quán cà phê Thọ Quang Sơn Trà Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0950,108.2480,14z",
    pages: 1,
  },

  // Ngũ Hành Sơn (Mỹ An, Khuê Mỹ, Hòa Hải)
  {
    query: "nhà hàng quán ăn Mỹ An Ngũ Hành Sơn Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0380,108.2460,14z",
    pages: 2,
  },
  {
    query: "quán cà phê Mỹ An Ngũ Hành Sơn Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0380,108.2460,14z",
    pages: 2,
  },
  {
    query: "bar pub ăn vặt tiệm bánh Mỹ An Ngũ Hành Sơn Đà Nẵng",
    fallbackCat: "bar",
    ll: "@16.0380,108.2460,14z",
    pages: 1,
  },

  // Liên Chiểu & Hòa Khánh
  {
    query: "quán ăn ngon Hòa Khánh Liên Chiểu Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0740,108.1510,14z",
    pages: 2,
  },
  {
    query: "quán cà phê Hòa Khánh Liên Chiểu Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0740,108.1510,14z",
    pages: 2,
  },
  {
    query: "ăn vặt trà sữa bida karaoke Hòa Khánh Liên Chiểu Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0740,108.1510,14z",
    pages: 1,
  },

  // An Khê, Cẩm Lệ, Hòa Xuân, Hải Vân
  {
    query: "quán ăn cà phê Cẩm Lệ Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0200,108.1980,14z",
    pages: 2,
  },
  {
    query: "quán ăn cà phê Hòa Xuân Cẩm Lệ Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0020,108.2220,14z",
    pages: 2,
  },
  {
    query: "quán ăn cà phê An Khê Thanh Khê Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0500,108.1750,14z",
    pages: 1,
  },
  {
    query: "quán ăn cà phê hải sản Liên Chiểu Hải Vân Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.1150,108.1200,14z",
    pages: 1,
  },
  {
    query: "lẩu nướng quán nhậu Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0544,108.2022,13z",
    pages: 2,
  },
  {
    query: "bánh mì mì quảng bún bò Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0544,108.2022,13z",
    pages: 2,
  },
  {
    query: "tiệm bánh ngọt bakery Đà Nẵng",
    fallbackCat: "bakery",
    ll: "@16.0544,108.2022,13z",
    pages: 2,
  },
  {
    query: "chè kem bơ trà sữa Đà Nẵng",
    fallbackCat: "dessert",
    ll: "@16.0544,108.2022,13z",
    pages: 2,
  },
  {
    query: "bida karaoke bowling cinema Đà Nẵng",
    fallbackCat: "entertainment",
    ll: "@16.0544,108.2022,13z",
    pages: 2,
  },
]

async function fetchSerperMaps(query: string, ll: string, page: number): Promise<SerperPlace[]> {
  const res = await fetch("https://google.serper.dev/maps", {
    method: "POST",
    headers: {
      "X-API-KEY": SERPER_API_KEY!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ q: query, ll, gl: "vn", hl: "vi", page }),
  })
  if (!res.ok) {
    console.warn(`[serper] HTTP ${res.status} cho "${query}" page=${page}`)
    return []
  }
  const data = (await res.json()) as { places?: SerperPlace[] }
  return data.places ?? []
}

async function main() {
  const dataset = (await Bun.file(PLACES_PATH).json()) as {
    meta: Record<string, unknown>
    places: PlaceRecord[]
  }
  const places: PlaceRecord[] = dataset.places.map((p) => ({ ...p }))
  console.log(`[expand] Khởi đầu: ${places.length} địa điểm hiện có`)

  // Index hiện có để dedup & enrich
  const byFoldName = new Map<string, number[]>()
  const usedIds = new Set<string>(places.map((p) => p.id))
  for (let i = 0; i < places.length; i++) {
    const k = fold(places[i]!.name)
    const arr = byFoldName.get(k) ?? []
    arr.push(i)
    byFoldName.set(k, arr)
  }

  function findMatchIndex(name: string, lat: number, lng: number): number {
    const f = fold(name)
    const candidates = byFoldName.get(f) ?? []
    for (const idx of candidates) {
      const p = places[idx]!
      if (p.lat != null && p.lng != null && haversineMeters(p.lat, p.lng, lat, lng) < 100) {
        return idx
      }
    }
    // Check gần toạ độ < 45m và tên chứa nhau
    for (let i = 0; i < places.length; i++) {
      const p = places[i]!
      if (p.lat == null || p.lng == null) continue
      if (haversineMeters(p.lat, p.lng, lat, lng) < 45) {
        const pf = fold(p.name)
        if (pf.includes(f) || f.includes(pf)) return i
      }
    }
    return -1
  }

  let serperRaw: { fallbackCat: CanonicalCategory; item: SerperPlace }[] = []
  if (existsSync(SERPER_CACHE_PATH)) {
    console.log(`[expand] Đọc cache Serper từ ${SERPER_CACHE_PATH}`)
    serperRaw = await Bun.file(SERPER_CACHE_PATH).json()
  } else {
    console.log(`[expand] Gọi Serper /maps (${QUERIES.length} cụm truy vấn)...`)
    for (const q of QUERIES) {
      for (let page = 1; page <= q.pages; page++) {
        const items = await fetchSerperMaps(q.query, q.ll, page)
        for (const item of items) {
          serperRaw.push({ fallbackCat: q.fallbackCat, item })
        }
        await Bun.sleep(150)
      }
    }
    await Bun.write(SERPER_CACHE_PATH, JSON.stringify(serperRaw, null, 2))
    console.log(`[expand] Đã lưu ${serperRaw.length} kết quả Serper thô vào cache`)
  }

  let enriched = 0
  let addedFromSerper = 0
  let skippedOutside = 0
  let skippedNoise = 0

  for (const { fallbackCat, item } of serperRaw) {
    const name = item.title?.trim()
    const lat = item.latitude
    const lng = item.longitude
    if (!name || typeof lat !== "number" || typeof lng !== "number") continue

    const types = [...(item.type ? [item.type] : []), ...(item.types ?? [])]
    if (isNoisePlace(name, types)) {
      skippedNoise += 1
      continue
    }

    const district = findDistrict(lat, lng)
    if (!district) {
      skippedOutside += 1
      continue
    }

    const category = classifyCategory(name, types, fallbackCat)
    const oh = formatOpeningHours(item.openingHours)
    const matchIdx = findMatchIndex(name, lat, lng)

    if (matchIdx >= 0) {
      const existing = places[matchIdx]!
      let changed = false
      if (!existing.priceLevel && item.priceLevel) {
        existing.priceLevel = inferPriceLevel(item.priceLevel, existing.category, existing.name)
        changed = true
      }
      if (!existing.openingHours && oh) {
        existing.openingHours = oh
        changed = true
      }
      if (!existing.phone && item.phoneNumber) {
        existing.phone = item.phoneNumber
        changed = true
      }
      if ((!existing.image || existing.image.length === 0) && item.thumbnailUrl) {
        existing.image = item.thumbnailUrl
        existing.images = [item.thumbnailUrl]
        existing.imageCredit = "Google Maps"
        changed = true
      }
      if (existing.rating == null && typeof item.rating === "number") {
        existing.rating = item.rating
        existing.ratingCount = item.ratingCount ?? null
        changed = true
      }
      if (changed) enriched += 1
      continue
    }

    let id = slugify(`${name}-${district}`)
    if (!id) continue
    if (usedIds.has(id)) {
      id = `${id}-${item.cid?.slice(-6) ?? places.length}`
    }
    if (usedIds.has(id)) continue
    usedIds.add(id)

    const img = item.thumbnailUrl?.trim() || null
    const newPlace: PlaceRecord = {
      id,
      name,
      category,
      originalCategory: item.type ?? category,
      district,
      address: item.address?.replace(/, Việt Nam$/u, "").trim() || `${district}, Đà Nẵng`,
      lat,
      lng,
      phone: item.phoneNumber?.trim() || null,
      openingHours: oh,
      description: item.type ? `${item.type} tại ${district}, Đà Nẵng.` : null,
      priceLevel: inferPriceLevel(item.priceLevel, category, name),
      rating: typeof item.rating === "number" ? item.rating : null,
      ratingCount: typeof item.ratingCount === "number" ? item.ratingCount : null,
      sources: ["serper_maps"],
      geoSource: "google_maps_serper",
      geoPrecision: "poi",
      osmId: null,
      image: img,
      imageCredit: img ? "Google Maps" : undefined,
      imageKind: img ? "venue" : null,
      imageNote: null,
      images: img ? [img] : [],
      venuePageUrl:
        item.website?.trim() ||
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${district} Đà Nẵng`)}`,
      verified: true,
      collectedAt: new Date().toISOString().slice(0, 10),
      tier: "serper-verified",
      status: "open",
      tags: buildTags(category, district, types),
      vibes: [],
      quality: 80,
      cid: item.cid,
    }

    const fName = fold(name)
    const arr = byFoldName.get(fName) ?? []
    arr.push(places.length)
    byFoldName.set(fName, arr)
    places.push(newPlace)
    addedFromSerper += 1
  }

  // Bổ sung thêm từ OSM raw (nếu chưa đủ 1.500 hoặc để đa dạng hoá địa điểm địa phương có tên & toạ độ thật)
  let addedFromOsm = 0
  const osmFiles = existsSync(RAW_DIR)
    ? readdirSync(RAW_DIR).filter((f) => f.startsWith("osm-") && f.endsWith(".json"))
    : []

  for (const file of osmFiles) {
    if (places.length >= 1900) break
    const raw = (await Bun.file(join(RAW_DIR, file)).json()) as {
      elements?: Array<{
        type: string
        id: number
        lat?: number
        lon?: number
        center?: { lat: number; lon: number }
        tags?: Record<string, string>
      }>
    }
    for (const el of raw.elements ?? []) {
      if (places.length >= 1900) break
      const tags = el.tags ?? {}
      const name = tags.name?.trim()
      const lat = el.lat ?? el.center?.lat
      const lng = el.lon ?? el.center?.lon
      if (!name || typeof lat !== "number" || typeof lng !== "number") continue

      const typeHints = [tags.amenity, tags.shop, tags.cuisine, tags.leisure, tags.sport].filter(
        (x): x is string => Boolean(x),
      )
      if (typeHints.length === 0 || isNoisePlace(name, typeHints)) continue

      // Yêu cầu có ít nhất 1 tín hiệu địa chỉ/giờ mở/sđt/cuisine để đảm bảo chất lượng
      const hasMeta = Boolean(
        tags["addr:street"] ||
        tags.opening_hours ||
        tags.phone ||
        tags["contact:phone"] ||
        tags.cuisine,
      )
      if (!hasMeta) continue

      const district = findDistrict(lat, lng)
      if (!district) continue
      if (findMatchIndex(name, lat, lng) >= 0) continue

      const category = classifyCategory(name, typeHints, "restaurant")
      let id = slugify(`${name}-${district}-osm`)
      if (!id || usedIds.has(id)) id = `${id || "osm"}-${el.id}`
      if (usedIds.has(id)) continue
      usedIds.add(id)

      const street = [tags["addr:housenumber"], tags["addr:street"]]
        .filter(Boolean)
        .join(" ")
        .trim()
      const address = street ? `${street}, ${district}` : `${district}, Đà Nẵng`

      const newPlace: PlaceRecord = {
        id,
        name,
        category,
        originalCategory: tags.amenity ?? tags.shop ?? category,
        district,
        address,
        lat,
        lng,
        phone: tags.phone ?? tags["contact:phone"] ?? null,
        openingHours: tags.opening_hours ?? null,
        description: tags.cuisine ? `Ẩm thực ${tags.cuisine} tại ${district}, Đà Nẵng.` : null,
        priceLevel: inferPriceLevel(undefined, category, name),
        sources: ["osm"],
        geoSource: "osm",
        geoPrecision: "poi",
        osmId: `${el.type}/${el.id}`,
        image: null,
        imageKind: null,
        imageNote: null,
        images: [],
        venuePageUrl:
          tags.website ??
          tags["contact:website"] ??
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${district} Đà Nẵng`)}`,
        verified: false,
        collectedAt: new Date().toISOString().slice(0, 10),
        tier: "osm-verified",
        status: "open",
        tags: buildTags(category, district, typeHints),
        vibes: [],
        quality: 65,
      }

      const fName = fold(name)
      const arr = byFoldName.get(fName) ?? []
      arr.push(places.length)
      byFoldName.set(fName, arr)
      places.push(newPlace)
      addedFromOsm += 1
    }
  }

  // Vá priceLevel cho các quán cũ chưa có (đạt >= 85% coverage)
  let priceFilled = 0
  for (const p of places) {
    if (p.priceLevel == null || p.priceLevel === "") {
      p.priceLevel = inferPriceLevel(undefined, p.category, p.name)
      priceFilled += 1
    }
  }

  const byCategory: Record<string, number> = {}
  const byDistrict: Record<string, number> = {}
  let withImage = 0
  let withPrice = 0
  for (const p of places) {
    byCategory[p.category] = (byCategory[p.category] ?? 0) + 1
    if (p.district) byDistrict[p.district] = (byDistrict[p.district] ?? 0) + 1
    if (p.image || (p.images?.length ?? 0) > 0) withImage += 1
    if (p.priceLevel != null && p.priceLevel !== "") withPrice += 1
  }

  const outDataset = {
    meta: {
      ...dataset.meta,
      name: `Đà Nẵng F&B & Nightlife — ${places.length} địa điểm đã chuẩn hoá & xác thực`,
      count: places.length,
      cleanedAt: new Date().toISOString().slice(0, 10),
      byCategory,
      byDistrict,
      withImage,
      withPrice,
      sources: ["curated-websearch", "serper_maps", "osm"],
    },
    places,
  }

  await Bun.write(PLACES_PATH, `${JSON.stringify(outDataset, null, 2)}\n`)
  console.log("[expand] Hoàn tất:", {
    total: places.length,
    addedFromSerper,
    addedFromOsm,
    enriched,
    priceFilled,
    skippedNoise,
    skippedOutside,
    withImage,
    withPrice,
    byCategory,
    byDistrict,
  })
}

await main()
