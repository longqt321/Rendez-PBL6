import { Hono } from "hono"
import { LRUCache } from "lru-cache"
import {
  syncedLocationSchema,
  upsertSyncedLocationInputSchema,
  type CityLandmark,
  type SyncedLocation,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import { decryptJsonForUser, encryptJsonForUser, hmacIdentifier } from "../lib/crypto"
import { ApiError } from "../lib/errors"
import { jsonWithCache, noStore } from "../lib/http-cache"
import { logger } from "../lib/logger"
import { prisma } from "../lib/prisma"
import { rateLimit } from "../lib/rate-limit"
import { getRedis } from "../lib/redis"
import { requireAuth } from "../lib/session"

const SYNCED_LOCATION_TTL_SECONDS = 4 * 60 * 60 // 4 giờ
const SYNCED_LOCATION_KEY_PREFIX = "user:location:"
const GEOCODE_CACHE_TTL_MS = 60 * 60 * 1000 // 1 giờ

export interface GeocodeSuggestion {
  id: string
  name: string
  address: string
  lat: number
  lng: number
}

// Dùng LRUCache chuẩn của cộng đồng để giới hạn số lượng entry và tự động thu hồi TTL
const geocodeCache = new LRUCache<string, GeocodeSuggestion[]>({
  max: 500,
  ttl: GEOCODE_CACHE_TTL_MS,
})

const GEOCODE_RATE_LIMIT = rateLimit({
  scope: "geocode",
  limit: 30,
  windowSeconds: 60,
  byUser: true,
})

// Fallback in-memory có giới hạn kích thước (LRUCache) khi chưa kết nối Redis (giá trị vẫn được mã hóa AES-256-GCM).
const memoryLocations = new LRUCache<string, string>({
  max: 5_000,
  ttl: SYNCED_LOCATION_TTL_SECONDS * 1000,
})

const LOCATION_PUT_RATE_LIMIT = rateLimit({
  scope: "me-location",
  limit: 10,
  windowSeconds: 60,
  byUser: true,
})

function getSyncedLocationKey(userId: string): string {
  return `${SYNCED_LOCATION_KEY_PREFIX}${hmacIdentifier("location", userId)}`
}

async function readSyncedLocation(userId: string): Promise<SyncedLocation | null> {
  const key = getSyncedLocationKey(userId)
  const redis = getRedis()
  let sealed: string | null

  if (redis) {
    try {
      sealed = await redis.get(key)
    } catch (err) {
      logger.warn({ err }, "Lỗi đọc vị trí đồng bộ từ Redis — fallback memory")
      sealed = memoryLocations.get(key) ?? null
    }
  } else {
    sealed = memoryLocations.get(key) ?? null
  }
  if (!sealed) return null

  const decrypted = decryptJsonForUser<unknown>(userId, sealed)
  if (!decrypted) return null
  const parsed = syncedLocationSchema.safeParse(decrypted)
  return parsed.success ? parsed.data : null
}

async function writeSyncedLocation(userId: string, location: SyncedLocation): Promise<void> {
  const key = getSyncedLocationKey(userId)
  const sealed = encryptJsonForUser(userId, location)
  const redis = getRedis()
  if (redis) {
    try {
      await redis.set(key, sealed, "EX", SYNCED_LOCATION_TTL_SECONDS)
      memoryLocations.delete(key)
      return
    } catch (err) {
      logger.warn({ err }, "Lỗi ghi vị trí đồng bộ vào Redis — fallback memory")
    }
  }
  memoryLocations.set(key, sealed)
}

async function deleteSyncedLocation(userId: string): Promise<void> {
  const key = getSyncedLocationKey(userId)
  memoryLocations.delete(key)
  const redis = getRedis()
  if (redis) {
    try {
      await redis.del(key)
    } catch (err) {
      logger.debug({ err }, "Bỏ qua lỗi xoá khoá vị trí trên Redis")
    }
  }
}

export function createLocationRouter() {
  const router = new Hono<AppEnv>()

  /** Tìm kiếm địa chỉ / địa điểm qua OpenStreetMap Nominatim (ưu tiên Đà Nẵng). */
  router.get("/geocode", requireAuth, GEOCODE_RATE_LIMIT, async (c) => {
    const q = (c.req.query("q") ?? "").trim()
    if (q.length < 2 || q.length > 120) {
      return noStore(c, { items: [] as GeocodeSuggestion[] })
    }

    const cacheKey = q.toLowerCase()
    const cached = geocodeCache.get(cacheKey)
    if (cached) {
      return jsonWithCache(c, { items: cached }, { maxAge: 300, scope: "private" })
    }

    const url = new URL("https://nominatim.openstreetmap.org/search")
    url.searchParams.set("format", "jsonv2")
    url.searchParams.set("q", q)
    url.searchParams.set("countrycodes", "vn")
    url.searchParams.set("viewbox", "107.9,16.25,108.4,15.9")
    url.searchParams.set("bounded", "0")
    url.searchParams.set("limit", "6")
    url.searchParams.set("accept-language", "vi")

    try {
      const res = await fetch(url.toString(), {
        headers: { "User-Agent": "RendezApp/1.0 (https://rendez.local)" },
        signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) {
        logger.warn({ status: res.status }, "Nominatim geocode trả về lỗi")
        return noStore(c, { items: [] as GeocodeSuggestion[] })
      }
      const rows = (await res.json()) as Array<{
        place_id: number
        name?: string
        display_name: string
        lat: string
        lon: string
      }>
      const items: GeocodeSuggestion[] = rows
        .map((row) => {
          const lat = Number.parseFloat(row.lat)
          const lng = Number.parseFloat(row.lon)
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
          const firstSegment = row.display_name.split(",")[0]?.trim() || row.display_name
          return {
            id: String(row.place_id),
            name: row.name?.trim() || firstSegment,
            address: row.display_name,
            lat,
            lng,
          }
        })
        .filter((x): x is GeocodeSuggestion => x !== null)

      geocodeCache.set(cacheKey, items)
      return jsonWithCache(c, { items }, { maxAge: 300, scope: "private" })
    } catch (err) {
      logger.warn({ err }, "Không thể gọi Nominatim geocode")
      return noStore(c, { items: [] as GeocodeSuggestion[] })
    }
  })

  /** Danh sách địa danh nổi tiếng của thành phố (công khai). */
  router.get("/landmarks", async (c) => {
    const q = c.req.query("q")?.trim()
    const items = await prisma.cityLandmark.findMany({
      where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    })
    const payload: CityLandmark[] = items.map((lm) => ({
      id: lm.id,
      slug: lm.slug,
      name: lm.name,
      district: lm.district,
      lat: lm.lat,
      lng: lm.lng,
      sortOrder: lm.sortOrder,
    }))
    return jsonWithCache(c, { items: payload }, { maxAge: 300, scope: "public" })
  })

  /** Lấy vị trí GPS đồng bộ gần nhất từ điện thoại (lưu Redis đã mã hóa). */
  router.get("/me/location", requireAuth, async (c) => {
    const userId = c.get("userId")!
    const location = await readSyncedLocation(userId)
    return noStore(c, { location })
  })

  /** Đẩy vị trí GPS chính xác (accuracy <= 150m) từ điện thoại lên tài khoản. */
  router.put("/me/location", requireAuth, LOCATION_PUT_RATE_LIMIT, async (c) => {
    const userId = c.get("userId")!
    const rawBody = await c.req.json().catch(() => null)
    const parsed = upsertSyncedLocationInputSchema.safeParse(rawBody)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Tọa độ GPS không hợp lệ")
    }

    const location: SyncedLocation = {
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      accuracy: parsed.data.accuracy,
      updatedAt: new Date().toISOString(),
    }
    await writeSyncedLocation(userId, location)
    return noStore(c, { location })
  })

  /** Xóa vị trí đồng bộ trên Redis. */
  router.delete("/me/location", requireAuth, async (c) => {
    const userId = c.get("userId")!
    await deleteSyncedLocation(userId)
    return noStore(c, { cleared: true })
  })

  return router
}
