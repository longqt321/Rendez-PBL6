import { Hono } from "hono"
import { parseNaturalFilterQuery } from "@rendez/schema"
import type { AppEnv } from "../app"
import { prisma } from "../lib/prisma"
import {
  SLUG_ID_RE,
  decodeCursor,
  decodePlaceCursor,
  encodeCursor,
  encodePlaceCursor,
} from "../lib/cursor"
import { ApiError } from "../lib/errors"
import {
  findDidYouMean,
  findPublicPlace,
  listPlaces,
  listPlacesInMap,
  listSavedPlaces,
  parsePlaceFilters,
  selectPlacesQuery,
  toPlaceDto,
  type PlaceRow,
} from "../lib/places"
import { getViewer, requireAuth } from "../lib/session"
import { recordEventForRequest } from "../lib/interaction-events"
import { rateLimit } from "../lib/rate-limit"
import { listPosts } from "../lib/posts"
import { rankPlaceSuggestions } from "../lib/ranking"
import { createTtlCache, jsonWithCache } from "../lib/http-cache"
import { getDailyPicks, getPickDate } from "../lib/daily-picks"
import { getRecommendedPlaces } from "../lib/recommendations"
import {
  fetchPublishedRankCandidatesWithStatus,
  normalizeCaption,
  toSuggestionCandidate,
  toSuggestionPlaceSummary,
} from "../lib/suggestions"
import { registerPlaceMediaRoutes } from "./place-media"

const PLACES_PAGE_SIZE = 9

const PLACE_POSTS_PAGE_SIZE = 5

const MAP_MAX_PLACES = 300

const MAX_SUGGESTIONS = 10
const DEFAULT_SUGGESTIONS = 3

const MIN_CAPTION_CHARS = 8

const placesListCache = createTtlCache<{
  items: Awaited<ReturnType<typeof listPlaces>>["items"]
  next: string | null
  total: number
  relaxedFilters?: boolean
  didYouMean: string | null
}>({ ttlMs: 15_000, maxEntries: 256, namespace: "places-list" })

const dailyPicksCache = createTtlCache<Awaited<ReturnType<typeof getDailyPicks>>>({
  ttlMs: 300_000,
  maxEntries: 8,
  namespace: "daily-picks",
})

const mapPlacesCache = createTtlCache<Awaited<ReturnType<typeof listPlacesInMap>>>({
  ttlMs: 30_000,
  maxEntries: 256,
  namespace: "places-map",
})

const placeDetailCache = createTtlCache<NonNullable<Awaited<ReturnType<typeof findPublicPlace>>>>({
  ttlMs: 60_000,
  maxEntries: 512,
  namespace: "place-detail",
})

const recommendedPlacesCache = createTtlCache<Awaited<ReturnType<typeof getRecommendedPlaces>>>({
  ttlMs: 20_000,
  maxEntries: 256,
  namespace: "places-recommended",
})

export function invalidatePlacesReadCaches(): void {
  placesListCache.clear()
  dailyPicksCache.clear()
  mapPlacesCache.clear()
  placeDetailCache.clear()
  recommendedPlacesCache.clear()
}

export async function invalidateRecommendedCacheForActor(
  userId: string | null,
  anonId: string | null,
): Promise<void> {
  const prefix = userId ? `u:${userId}:` : anonId ? `${anonId}:` : null
  if (!prefix) return
  await recommendedPlacesCache.clear()
}

export function createPlacesRouter() {
  const router = new Hono<AppEnv>()

  router.get(
    "/places",
    rateLimit({ scope: "places-list", limit: 120, windowSeconds: 60 }),
    async (c) => {
      const filters = parsePlaceFilters(c.req.query())
      const rawCursor = c.req.query("cursor")
      const decoded = rawCursor ? decodePlaceCursor(rawCursor) : null
      if (rawCursor && !decoded) {
        throw new ApiError(400, "Cursor không hợp lệ")
      }
      // Cursor hợp lệ nhưng thuộc kiểu sắp xếp khác (đổi sort / link cũ) → trả
      // trang đầu thay vì 400: đổi sort là hành động hợp lệ, không được làm vỡ
      // trang. Xem comment ngoại lệ trong `lib/cursor.ts`.
      const cursor = decoded?.kind === filters.sort ? decoded : null

      const startedAt = performance.now()
      const cacheKey = JSON.stringify({ filters, cursor })
      const { value: cached, hit } = await placesListCache.getWithStatus(cacheKey, async () => {
        const page = await listPlaces(filters, cursor, PLACES_PAGE_SIZE)
        const didYouMean =
          page.total === 0 && filters.q !== undefined && filters.q.trim().length >= 3
            ? await findDidYouMean(filters.q)
            : null
        return {
          items: page.items,
          next: page.next ? encodePlaceCursor(page.next) : null,
          total: page.total,
          ...(page.relaxedFilters ? { relaxedFilters: true } : {}),
          didYouMean,
        }
      })
      c.set("cacheHit", hit)
      const tookMs = Math.round(performance.now() - startedAt)

      // Tín hiệu tìm kiếm cho recommendation (P0): chỉ ghi khi có `q` thật.
      if (filters.q !== undefined && filters.q.trim().length > 0) {
        void recordEventForRequest(c, "search_query", {
          query: filters.q,
          context: { resultsCount: cached.total },
        })
      }

      const parsedChips = filters.q ? parseNaturalFilterQuery(filters.q).chips : []

      return c.json({
        items: cached.items,
        next: cached.next,
        meta: {
          tookMs,
          cacheHit: hit,
          totalResults: cached.total,
          didYouMean: cached.didYouMean,
          ...(parsedChips.length > 0 ? { parsedFilters: parsedChips } : {}),
          ...(cached.relaxedFilters ? { relaxedFilters: true } : {}),
        },
      })
    },
  )

  // Đứng trước `/places/:id` — nếu không `:id` sẽ nuốt cả "map"/"saved"/"suggestions".
  router.get("/places/suggestions", async (c) => {
    const caption = c.req.query("q") ?? ""
    // Chặn query dài bất thường (lạm dụng/đo hiệu năng) — caption hợp lệ là
    // nội dung bài đăng, không bao giờ tới 500 ký tự.
    if (caption.length > 500) return c.json({ suggestions: [] })
    if (caption.trim().length < MIN_CAPTION_CHARS) return c.json({ suggestions: [] })

    const rawLimit = Number(c.req.query("limit") ?? DEFAULT_SUGGESTIONS)
    const limit = Number.isFinite(rawLimit)
      ? Math.min(MAX_SUGGESTIONS, Math.max(1, Math.trunc(rawLimit)))
      : DEFAULT_SUGGESTIONS

    const startedAt = performance.now()
    const [captionNorm, candidates] = await Promise.all([
      normalizeCaption(caption),
      fetchPublishedRankCandidatesWithStatus(),
    ])
    const tookMs = Math.round(performance.now() - startedAt)

    // Cache ứng dụng của danh sách ứng viên — gắn vào context để middleware
    // metrics đếm `cacheHits` thật (không đoán).
    c.set("cacheHit", candidates.cacheHit)

    const ranked = rankPlaceSuggestions(
      captionNorm,
      candidates.rows.map(toSuggestionCandidate),
      limit,
    )
    return c.json({
      suggestions: ranked.map(({ candidate, reason }) => ({
        place: toSuggestionPlaceSummary(candidate.row, true),
        reason,
      })),
      meta: {
        tookMs,
        cacheHit: candidates.cacheHit,
        totalResults: ranked.length,
      },
    })
  })

  router.get("/places/daily-picks", async (c) => {
    const startedAt = performance.now()
    const pickDate = getPickDate()
    const { value: result, hit } = await dailyPicksCache.getWithStatus(pickDate, () =>
      getDailyPicks(pickDate),
    )
    c.set("cacheHit", hit)
    const tookMs = Math.round(performance.now() - startedAt)

    return jsonWithCache(
      c,
      {
        date: result.date,
        items: result.items,
        next: null,
        meta: { tookMs, cacheHit: hit, totalResults: result.items.length },
      },
      { maxAge: 300, etagData: { date: result.date, items: result.items } },
    )
  })

  router.get("/places/recommended", async (c) => {
    const viewer = await getViewer(c)
    const rawLimit = Number(c.req.query("limit") ?? 6)
    const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, Math.trunc(rawLimit))) : 6
    const anonId = viewer ? null : (c.req.query("anonId") ?? null)
    const latRaw = Number(c.req.query("lat"))
    const lngRaw = Number(c.req.query("lng"))
    const hasCoords =
      c.req.query("lat") !== undefined &&
      c.req.query("lng") !== undefined &&
      Number.isFinite(latRaw) &&
      Number.isFinite(lngRaw) &&
      latRaw >= -90 &&
      latRaw <= 90 &&
      lngRaw >= -180 &&
      lngRaw <= 180
    const coords = hasCoords ? { lat: latRaw, lng: lngRaw } : {}

    const startedAt = performance.now()
    const coordKey = hasCoords ? `:${latRaw.toFixed(2)},${lngRaw.toFixed(2)}` : ""
    const cacheKey = viewer
      ? `u:${viewer.id}:${limit}${coordKey}`
      : `${anonId ?? "guest"}:${limit}${coordKey}`
    const cached = await recommendedPlacesCache.getWithStatus(cacheKey, () =>
      getRecommendedPlaces(
        { userId: viewer?.id ?? null, anonId: viewer ? null : anonId, ...coords },
        limit,
      ),
    )
    const result = cached.value
    const cacheHit = cached.hit
    c.set("cacheHit", cacheHit)
    const tookMs = Math.round(performance.now() - startedAt)

    return c.json({
      items: result.items,
      next: null,
      meta: {
        tookMs,
        cacheHit,
        totalResults: result.items.length,
        strategy: result.strategy,
        seedCount: result.seedCount,
      },
    })
  })

  router.get("/places/map", async (c) => {
    const filters = parsePlaceFilters(c.req.query())
    const startedAt = performance.now()
    const { value: result, hit } = await mapPlacesCache.getWithStatus(JSON.stringify(filters), () =>
      listPlacesInMap(filters, MAP_MAX_PLACES),
    )
    c.set("cacheHit", hit)
    const tookMs = Math.round(performance.now() - startedAt)

    const parsedChips = filters.q ? parseNaturalFilterQuery(filters.q).chips : []

    return jsonWithCache(
      c,
      {
        items: result.items,
        total: result.total,
        meta: {
          tookMs,
          cacheHit: hit,
          totalResults: result.total,
          ...(parsedChips.length > 0 ? { parsedFilters: parsedChips } : {}),
          ...(result.relaxedFilters ? { relaxedFilters: true } : {}),
        },
      },
      { maxAge: 30, etagData: { items: result.items, total: result.total } },
    )
  })

  router.get("/places/saved", requireAuth, async (c) => {
    const rawCursor = c.req.query("cursor")
    const cursor = rawCursor ? decodeCursor(rawCursor) : null
    if (rawCursor && !cursor) throw new ApiError(400, "Cursor không hợp lệ")

    const page = await listSavedPlaces(c.get("userId"), cursor, PLACES_PAGE_SIZE)
    return c.json({
      items: page.items,
      next: page.next ? encodeCursor(page.next) : null,
      total: page.total,
    })
  })

  router.get("/places/:id/posts", async (c) => {
    const id = c.req.param("id")
    if (!SLUG_ID_RE.test(id)) throw new ApiError(404, "Không tìm thấy địa điểm")

    const place = await findPublicPlace(id)
    if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")

    const rawCursor = c.req.query("cursor")
    const cursor = rawCursor ? decodeCursor(rawCursor) : null
    if (rawCursor && !cursor) throw new ApiError(400, "Cursor không hợp lệ")

    const viewer = await getViewer(c)
    const page = await listPosts({
      filter: "all",
      viewerId: viewer?.id ?? null,
      placeId: id,
      cursor,
      pageSize: PLACE_POSTS_PAGE_SIZE,
    })
    return c.json({ items: page.items, next: page.next ? encodeCursor(page.next) : null })
  })

  registerPlaceMediaRoutes(router, invalidatePlacesReadCaches)

  router.get("/places/:id/similar", async (c) => {
    const id = c.req.param("id")
    if (!SLUG_ID_RE.test(id)) throw new ApiError(404, "Không tìm thấy địa điểm")

    const place = await findPublicPlace(id)
    if (!place) throw new ApiError(404, "Không tìm thấy địa điểm")

    // 2 bước: lấy top-50 gần nhất qua HNSW halfvec trước rồi mới re-rank theo metadata + affinity_cache
    const vectorRanked = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL hnsw.iterative_scan = relaxed_order")
      return tx.$queryRaw<{ id: string }[]>`
        WITH src AS (
          SELECT pe.embedding, p.category, p.district, p.price_level
          FROM places p
          LEFT JOIN place_embeddings pe ON pe.place_id = p.id
          WHERE p.id = ${id}
        ),
        knn AS (
          SELECT p.id, p.category, p.district, p.price_level, p.created_at,
                 GREATEST(0.0, 1.0 - (pe.embedding <=> src.embedding))::float8 AS vec_sim
          FROM place_embeddings pe
          JOIN places p ON p.id = pe.place_id
          CROSS JOIN src
          WHERE src.embedding IS NOT NULL
            AND p.id <> ${id}
            AND p.published_at IS NOT NULL
            AND p.status <> 'closed'
            AND p.deleted_at IS NULL
          ORDER BY pe.embedding <=> src.embedding ASC
          LIMIT 50
        ),
        aff AS (
          SELECT (elem->>'id') AS related_id, (elem->>'score')::float8 AS aff_score
          FROM affinity_cache ac,
               LATERAL jsonb_array_elements(ac.related) AS elem
          WHERE ac.place_id = ${id}
        )
        SELECT k.id
        FROM knn k
        CROSS JOIN src
        LEFT JOIN aff ON aff.related_id = k.id
        ORDER BY (
          0.55 * k.vec_sim +
          0.20 * CASE WHEN k.category = src.category THEN 1.0 ELSE 0.0 END +
          0.10 * CASE WHEN k.district IS NOT NULL AND k.district = src.district THEN 1.0 ELSE 0.0 END +
          0.05 * CASE WHEN k.price_level IS NOT NULL AND src.price_level IS NOT NULL AND k.price_level = src.price_level THEN 1.0 ELSE 0.0 END +
          0.10 * LEAST(1.0, COALESCE(aff.aff_score, 0.0))
        ) DESC, k.created_at DESC
        LIMIT 6
      `
    })

    const rankedIds = vectorRanked.map((r) => r.id)
    const rows =
      rankedIds.length > 0
        ? await selectPlacesQuery()
            .where("p.id", "in", rankedIds)
            .where("p.published_at", "is not", null)
            .where("p.status", "!=", "closed")
            .where("p.deleted_at", "is", null)
            .execute()
        : []
    const byId = new Map(rows.map((r) => [r.id, r]))
    const ordered = rankedIds
      .map((rid) => byId.get(rid))
      .filter((r): r is NonNullable<typeof r> => r !== undefined)

    const items = ordered.map((r) => toPlaceDto(r as PlaceRow))
    return jsonWithCache(c, { items }, { maxAge: 60 })
  })

  router.get("/places/:id", async (c) => {
    const id = c.req.param("id")
    if (!SLUG_ID_RE.test(id)) throw new ApiError(404, "Không tìm thấy địa điểm")

    const { value: place, hit } = await placeDetailCache.getWithStatus(id, async () => {
      const found = await findPublicPlace(id)
      if (!found) throw new ApiError(404, "Không tìm thấy địa điểm")
      return found
    })
    c.set("cacheHit", hit)
    // Fire-and-forget: telemetry không được cộng round-trip DB vào latency.
    void recordEventForRequest(c, "place_detail_view", { placeId: id })
    return jsonWithCache(c, place, { maxAge: 60 })
  })

  return router
}
