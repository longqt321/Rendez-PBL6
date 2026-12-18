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

const SYNCED_LOCATION_TTL_SECONDS = 4 * 60 * 60
const SYNCED_LOCATION_KEY_PREFIX = "user:location:"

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

  router.get("/me/location", requireAuth, async (c) => {
    const userId = c.get("userId")
    const location = await readSyncedLocation(userId)
    return noStore(c, { location })
  })

  router.put("/me/location", requireAuth, LOCATION_PUT_RATE_LIMIT, async (c) => {
    const userId = c.get("userId")
    const rawBody = await c.req.json<unknown>().catch(() => null)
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

  router.delete("/me/location", requireAuth, async (c) => {
    const userId = c.get("userId")
    await deleteSyncedLocation(userId)
    return noStore(c, { cleared: true })
  })

  return router
}
