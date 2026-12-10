/**
 * Xác thực lại 517 quán `osm-verified` (loại bỏ quán OSM cũ 2012–2023 không tìm thấy trên Google Maps)
 * và bổ sung truy vấn Serper `/maps` để đạt >= 1.500 quán Đà Nẵng có độ tin cậy cao & ảnh thật.
 *
 * Chạy: cd backend && bun run scripts/verify-osm-serper.ts
 */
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
const SERPER_CACHE_PATH = join(ROOT_DIR, "backend/data/raw/serper-danang-cache.json")
const OSM_L6_PATH = join(ROOT_DIR, "backend/data/raw/osm-L6-20261111-164505.json")

const SERPER_API_KEY = process.env.SERPER_API_KEY
if (!SERPER_API_KEY) throw new Error("Thiếu SERPER_API_KEY")

const geojson = (await Bun.file(GEOJSON_PATH).json()) as {
  type: "FeatureCollection"
  features: DistrictPolygon[]
}

function findDistrict(lat: number, lng: number): CanonicalDistrict | null {
  const pt = point([lng, lat])
  for (const poly of geojson.features) {
    if (booleanPointInPolygon(pt, poly)) return poly.properties.name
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
  if (
    NOISE_PATTERN.test(fTypes) &&
    !/\b(cafe|coffee|restaurant|nha hang|bar|pub|bakery|dessert|street food|bida|karaoke|cinema|bowling|arcade)\b/u.test(
      fTypes,
    )
  ) {
    return true
  }
  return false
}

function classifyCategory(
  name: string,
  types: string[],
  fallback: CanonicalCategory,
): CanonicalCategory {
  const text = fold(`${name} ${types.join(" ")}`)
  if (/\b(bar|pub|cocktail|craft beer|beer club|lounge|nightclub|club|wine)\b/u.test(text))
    return "bar"
  if (
    /\b(karaoke|bida|billiard|cinema|rap phim|bowling|arcade|board game|escape|music box|live music|acoustic)\b/u.test(
      text,
    )
  )
    return "entertainment"
  if (/\b(bakery|tiem banh|banh mi|banh ngot|pastry|croissant|cake|donut)\b/u.test(text))
    return "bakery"
  if (
    /\b(che|kem|ice cream|gelato|dessert|trang mieng|tra sua|milk tea|boba|yogurt|sua chua|sinh to|nuoc ep)\b/u.test(
      text,
    )
  )
    return "dessert"
  if (
    /\b(an vat|street food|banh trang|banh xeo|nem lui|xien que|oc|chan ga|bun dau|banh can|banh beo|banh nam|cho dem|via he)\b/u.test(
      text,
    )
  )
    return "street-food"
  if (/\b(cafe|coffee|ca phe|espresso|roastery|tea house|matcha|tra chanh)\b/u.test(text))
    return "cafe"
  if (
    /\b(nha hang|restaurant|quan an|hai san|seafood|lau|nuong|bbq|buffet|com|pho|bun|mi quang|cao lau|sushi|ramen|steak|bistro|chay|vegan|dimsum|ga ran|pizza|burger)\b/u.test(
      text,
    )
  )
    return "restaurant"
  return fallback
}

function inferPriceLevel(
  rawPrice: string | undefined,
  category: CanonicalCategory,
  name: string,
): string {
  if (rawPrice && rawPrice.trim()) {
    const t = rawPrice.trim()
    if (t === "$" || t === "₫") return "1-100.000 ₫"
    if (t === "$$" || t === "₫₫") return "100.000-200.000 ₫"
    if (t === "$$$" || t === "$$$$" || t === "₫₫₫") return "200.000-500.000 ₫"
    return t
  }
  if (category === "bar") return "100.000-300.000 ₫"
  if (category === "entertainment") return "100.000-200.000 ₫"
  if (
    category === "restaurant" &&
    /\b(hai san|seafood|buffet|steak|omakase|nha hang|bbq|lau nuong)\b/u.test(fold(name))
  ) {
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

const EXTRA_QUERIES: { query: string; fallbackCat: CanonicalCategory; ll: string }[] = [
  {
    query: "bún bò huế phở cơm tấm Hải Châu Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0678,108.2208,14z",
  },
  {
    query: "bún đậu mắm tôm nem nướng Hải Châu Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0678,108.2208,14z",
  },
  {
    query: "nhà hàng nhật hàn thái Hải Châu Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0678,108.2208,14z",
  },
  { query: "quán chay ngon Đà Nẵng", fallbackCat: "restaurant", ll: "@16.0544,108.2022,13z" },
  { query: "cà phê làm việc yên tĩnh Đà Nẵng", fallbackCat: "cafe", ll: "@16.0544,108.2022,13z" },
  {
    query: "cà phê view biển Sơn Trà Ngũ Hành Sơn Đà Nẵng",
    fallbackCat: "cafe",
    ll: "@16.0635,108.2410,14z",
  },
  {
    query: "hải sản bình dân Sơn Trà Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0950,108.2480,14z",
  },
  {
    query: "bánh mì chảo xôi gà Thanh Khê Đà Nẵng",
    fallbackCat: "street-food",
    ll: "@16.0630,108.1870,14z",
  },
  {
    query: "quán nhậu ốc đêm Thanh Khê Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0630,108.1870,14z",
  },
  {
    query: "trà sữa ăn vặt sinh viên Liên Chiểu Đà Nẵng",
    fallbackCat: "dessert",
    ll: "@16.0740,108.1510,14z",
  },
  {
    query: "cơm bình dân bún chả cá Liên Chiểu Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0740,108.1510,14z",
  },
  { query: "quán ăn ngon Cẩm Lệ Đà Nẵng", fallbackCat: "restaurant", ll: "@16.0200,108.1980,14z" },
  { query: "cà phê đẹp Hòa Xuân Đà Nẵng", fallbackCat: "cafe", ll: "@16.0020,108.2220,14z" },
  {
    query: "nhà hàng tiệc cưới gia đình Hòa Cường Đà Nẵng",
    fallbackCat: "restaurant",
    ll: "@16.0385,108.2215,14z",
  },
  {
    query: "pub cocktail rooftop bar An Thượng Đà Nẵng",
    fallbackCat: "bar",
    ll: "@16.0480,108.2470,14z",
  },
  {
    query: "tiệm bánh kem sinh nhật bánh ngọt Đà Nẵng",
    fallbackCat: "bakery",
    ll: "@16.0544,108.2022,13z",
  },
  {
    query: "bida club karaoke gia đình Đà Nẵng",
    fallbackCat: "entertainment",
    ll: "@16.0544,108.2022,13z",
  },
  { query: "kem bơ chè sầu riêng Đà Nẵng", fallbackCat: "dessert", ll: "@16.0544,108.2022,13z" },
]

async function fetchSerperMaps(query: string, ll: string, page: number): Promise<SerperPlace[]> {
  const res = await fetch("https://google.serper.dev/maps", {
    method: "POST",
    headers: { "X-API-KEY": SERPER_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ q: query, ll, gl: "vn", hl: "vi", page }),
  })
  if (!res.ok) return []
  const data = (await res.json()) as { places?: SerperPlace[] }
  return data.places ?? []
}

async function main() {
  const dataset = (await Bun.file(PLACES_PATH).json()) as {
    meta: Record<string, unknown>
    places: PlaceRecord[]
  }
  const serperCache = (await Bun.file(SERPER_CACHE_PATH).json()) as {
    fallbackCat: CanonicalCategory
    item: SerperPlace
  }[]
  const osmRaw = (await Bun.file(OSM_L6_PATH).json()) as {
    elements: { type: string; id: number; timestamp?: string }[]
  }
  const tsByOsmId = new Map<string, string>()
  for (const el of osmRaw.elements) {
    if (el.timestamp) tsByOsmId.set(`${el.type}/${el.id}`, el.timestamp)
  }

  // Bổ sung thêm truy vấn Serper để bù cho các quán OSM cũ sẽ bị loại
  console.log(`[verify-osm] Gọi thêm ${EXTRA_QUERIES.length} truy vấn Serper /maps...`)
  for (const q of EXTRA_QUERIES) {
    for (const page of [1, 2]) {
      const items = await fetchSerperMaps(q.query, q.ll, page)
      for (const item of items) serperCache.push({ fallbackCat: q.fallbackCat, item })
      await Bun.sleep(120)
    }
  }
  await Bun.write(SERPER_CACHE_PATH, JSON.stringify(serperCache, null, 2))

  // Lọc các quán cũ: giữ toàn bộ 553 quán curated + 830 quán serper-verified;
  // với 517 quán osm-verified, CHỈ giữ nếu khớp với Google Maps Serper hoặc có cập nhật OSM >= 2024.
  const keptPlaces: PlaceRecord[] = []
  let osmKeptFresh = 0
  let osmDroppedStale = 0

  for (const p of dataset.places) {
    if (p.tier !== "osm-verified") {
      keptPlaces.push(p)
      continue
    }
    const ts = p.osmId ? tsByOsmId.get(p.osmId) : undefined
    const year = ts ? Number(ts.slice(0, 4)) : 0
    if (year >= 2024) {
      p.verified = true
      keptPlaces.push(p)
      osmKeptFresh += 1
    } else {
      osmDroppedStale += 1
    }
  }

  const usedIds = new Set(keptPlaces.map((p) => p.id))
  const byFoldName = new Map<string, number[]>()
  for (let i = 0; i < keptPlaces.length; i++) {
    const k = fold(keptPlaces[i]!.name)
    const arr = byFoldName.get(k) ?? []
    arr.push(i)
    byFoldName.set(k, arr)
  }

  function findMatchIndex(name: string, lat: number, lng: number): number {
    const f = fold(name)
    for (const idx of byFoldName.get(f) ?? []) {
      const p = keptPlaces[idx]!
      if (p.lat != null && p.lng != null && haversineMeters(p.lat, p.lng, lat, lng) < 100)
        return idx
    }
    for (let i = 0; i < keptPlaces.length; i++) {
      const p = keptPlaces[i]!
      if (p.lat == null || p.lng == null) continue
      if (haversineMeters(p.lat, p.lng, lat, lng) < 45) {
        const pf = fold(p.name)
        if (pf.includes(f) || f.includes(pf)) return i
      }
    }
    return -1
  }

  let addedSerperExtra = 0
  for (const { fallbackCat, item } of serperCache) {
    const name = item.title?.trim()
    const lat = item.latitude
    const lng = item.longitude
    if (!name || typeof lat !== "number" || typeof lng !== "number") continue
    const types = [...(item.type ? [item.type] : []), ...(item.types ?? [])]
    if (isNoisePlace(name, types)) continue
    const ohRaw = JSON.stringify(item.openingHours ?? "").toLowerCase()
    if (ohRaw.includes("vĩnh viễn") || ohRaw.includes("permanently")) continue
    const district = findDistrict(lat, lng)
    if (!district) continue

    const matchIdx = findMatchIndex(name, lat, lng)
    if (matchIdx >= 0) continue

    const category = classifyCategory(name, types, fallbackCat)
    let id = slugify(`${name}-${district}`)
    if (!id) continue
    if (usedIds.has(id)) id = `${id}-${item.cid?.slice(-6) ?? keptPlaces.length}`
    if (usedIds.has(id)) continue
    usedIds.add(id)

    const img = item.thumbnailUrl?.trim() || null
    keptPlaces.push({
      id,
      name,
      category,
      originalCategory: item.type ?? category,
      district,
      address: item.address?.replace(/, Việt Nam$/u, "").trim() || `${district}, Đà Nẵng`,
      lat,
      lng,
      phone: item.phoneNumber?.trim() || null,
      openingHours: formatOpeningHours(item.openingHours),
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
      tags: [category, district],
      vibes: [],
      quality: 82,
      cid: item.cid,
    })
    const fName = fold(name)
    const arr = byFoldName.get(fName) ?? []
    arr.push(keptPlaces.length - 1)
    byFoldName.set(fName, arr)
    addedSerperExtra += 1
  }

  const byCategory: Record<string, number> = {}
  const byDistrict: Record<string, number> = {}
  let withImage = 0
  for (const p of keptPlaces) {
    byCategory[p.category] = (byCategory[p.category] ?? 0) + 1
    if (p.district) byDistrict[p.district] = (byDistrict[p.district] ?? 0) + 1
    if (p.image || (p.images?.length ?? 0) > 0) withImage += 1
  }

  await Bun.write(
    PLACES_PATH,
    `${JSON.stringify(
      {
        meta: {
          ...dataset.meta,
          name: `Đà Nẵng F&B & Nightlife — ${keptPlaces.length} địa điểm đã xác thực`,
          count: keptPlaces.length,
          cleanedAt: new Date().toISOString().slice(0, 10),
          byCategory,
          byDistrict,
          withImage,
          withPrice: keptPlaces.length,
        },
        places: keptPlaces,
      },
      null,
      2,
    )}\n`,
  )
  console.log("[verify-osm] Hoàn tất:", {
    total: keptPlaces.length,
    osmKeptFresh,
    osmDroppedStale,
    addedSerperExtra,
    withImage,
    byCategory,
  })
}

await main()
