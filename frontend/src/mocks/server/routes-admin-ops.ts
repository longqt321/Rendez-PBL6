import { db, mockMetrics, paginate, query, requireMockRole, type Route } from "./context"

export const adminOpsMockRoutes: Route[] = [
  {
    method: "get",
    pattern: /^\/admin\/audit-logs$/,
    handler: (config) => {
      requireMockRole(config, ["admin", "moderator"])
      const { entity = "all", action = "all", q, cursor } = query(config)
      const needle = typeof q === "string" ? q.trim().toLowerCase() : ""
      const items = db.auditLogs.filter((entry) => {
        if (entity !== "all" && entry.entity !== entity) return false
        if (action !== "all" && entry.action !== action) return false
        if (
          needle &&
          !entry.action.toLowerCase().includes(needle) &&
          !(entry.entityId ?? "").toLowerCase().includes(needle) &&
          !(entry.actor?.handle ?? "").toLowerCase().includes(needle)
        ) {
          return false
        }
        return true
      })
      return paginate(items, cursor ?? null, 20)
    },
  },
  {
    method: "get",
    pattern: /^\/admin\/observability$/,
    handler: (config) => {
      requireMockRole(config, ["admin"])
      const { kind = "all", q } = query(config)
      const needle = typeof q === "string" ? q.trim().toLowerCase() : ""
      const now = Date.now()
      const allEvents = [
        {
          id: "obs-1",
          kind: "slow_request" as const,
          timestamp: new Date(now - 4 * 60_000).toISOString(),
          requestId: "req-mock-001",
          traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
          method: "GET",
          route: "/api/v1/places",
          status: 200,
          durationMs: 642,
          timing: { dbMs: 310, dbCount: 4, redisMs: 12, embedMs: 265, externalMs: 0, appMs: 55 },
          source: "backend",
        },
        {
          id: "obs-2",
          kind: "slow_request" as const,
          timestamp: new Date(now - 11 * 60_000).toISOString(),
          requestId: "req-mock-002",
          traceId: "9a1c8e2144d01fa9b8ce112a5c3d9011",
          method: "GET",
          route: "/api/v1/places/recommended",
          status: 200,
          durationMs: 538,
          timing: { dbMs: 240, dbCount: 3, redisMs: 18, embedMs: 210, externalMs: 0, appMs: 70 },
          source: "backend",
        },
        {
          id: "obs-3",
          kind: "web_vital" as const,
          timestamp: new Date(now - 15 * 60_000).toISOString(),
          route: "/discover",
          metric: "LCP" as const,
          value: 1420,
          rating: "good" as const,
          source: "frontend",
        },
      ]
      const filteredEvents = allEvents.filter((ev) => {
        if (kind !== "all" && ev.kind !== kind) return false
        if (!needle) return true
        return (
          (ev.route?.toLowerCase().includes(needle) ?? false) ||
          ("traceId" in ev && (ev.traceId?.toLowerCase().includes(needle) ?? false))
        )
      })
      return {
        latency: {
          uptimeMs: Date.now() - mockMetrics.startedAt,
          totalQueries: Math.max(
            24,
            [...mockMetrics.routes.values()].reduce((sum, count) => sum + count, 0),
          ),
          avgLatencyMs: 42,
          p50LatencyMs: 28,
          p95LatencyMs: 185,
          p99LatencyMs: 540,
          cacheHitRatio: 0.68,
          errors4xx: 3,
          errors5xx: 0,
          errorRate4xx: 0.013,
          errorRate5xx: 0,
          byEndpoint: [
            {
              route: "GET /api/v1/places",
              count: 84,
              avgMs: 68,
              p95Ms: 210,
              p99Ms: 642,
              cacheHits: 52,
              errorCount5xx: 0,
              errorRate5xx: 0,
            },
            {
              route: "GET /api/v1/places/recommended",
              count: 46,
              avgMs: 92,
              p95Ms: 295,
              p99Ms: 538,
              cacheHits: 28,
              errorCount5xx: 0,
              errorRate5xx: 0,
            },
            {
              route: "GET /api/v1/posts",
              count: 38,
              avgMs: 34,
              p95Ms: 95,
              p99Ms: 140,
              cacheHits: 21,
              errorCount5xx: 0,
              errorRate5xx: 0,
            },
            {
              route: "GET /api/v1/me",
              count: 62,
              avgMs: 14,
              p95Ms: 32,
              p99Ms: 48,
              cacheHits: 0,
              errorCount5xx: 0,
              errorRate5xx: 0,
            },
          ],
        },
        security: {
          unauthorized401: 2,
          forbidden403: 1,
          rateLimited429: 0,
        },
        infrastructure: {
          dbPool: { total: 4, idle: 3, waiting: 0, max: 20 },
          memoryRssMb: 128,
          heapUsedMb: 62,
          heapTotalMb: 96,
          redisConnected: true,
        },
        searchQuality24h: {
          totalSearches: 68,
          zeroResultSearches: 4,
          zeroResultRate: 0.059,
          topZeroQueries: [
            { query: "bánh mì chay mở 24h", count: 2 },
            { query: "omakase sơn trà", count: 2 },
          ],
        },
        webVitals: [
          { name: "LCP" as const, p75: 1420, samples: 24, good: 20, poor: 1 },
          { name: "INP" as const, p75: 96, samples: 18, good: 16, poor: 0 },
          { name: "CLS" as const, p75: 0.04, samples: 24, good: 22, poor: 0 },
        ],
        slowSql: [
          {
            query:
              "SELECT p.id, p.name, p.category FROM places p WHERE p.deleted_at IS NULL ORDER BY p.created_at DESC LIMIT $1",
            calls: 128,
            meanMs: 18.4,
            totalMs: 2355.2,
            rows: 2560,
          },
          {
            query:
              "SELECT event_type, COUNT(*)::int FROM interaction_events WHERE created_at >= NOW() - INTERVAL '24 hours' GROUP BY event_type",
            calls: 16,
            meanMs: 11.2,
            totalMs: 179.2,
            rows: 96,
          },
        ],
        behavior24h: [
          { eventType: "place_view", count: 142 },
          { eventType: "search_query", count: 68 },
          { eventType: "place_save", count: 31 },
          { eventType: "review_create", count: 14 },
        ],
        summary: { errorCount: 0, slowCount: 2 },
        events: filteredEvents,
      }
    },
  },
]
