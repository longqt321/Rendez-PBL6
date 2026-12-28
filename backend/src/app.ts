import { Hono, type Context } from "hono"
import { cors } from "hono/cors"
import { routePath } from "hono/route"
import { HTTPException } from "hono/http-exception"
import { bodyLimit } from "hono/body-limit"
import { secureHeaders } from "hono/secure-headers"
import { env } from "./env"
import { ApiError, buildProblemDetails, isNulByteError } from "./lib/errors"
import { db, sql } from "./lib/kysely"
import { logger } from "./lib/logger"
import {
  generateTraceId,
  parseTraceparent,
  runWithRequestContext,
  type RequestContextStore,
} from "./lib/request-context"
import { createApiRouter } from "./routes"
import type { UserRole } from "@rendez/schema"

interface AppVariables {
  requestId: string

  traceId: string

  userId: string

  userRole?: UserRole

  cacheHit?: boolean
}

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,64}$/

export type AppEnv = {
  Variables: AppVariables

  Bindings: { remoteAddress?: string }
}

export function createApp() {
  const app = new Hono<AppEnv>()

  app.use("*", async (c, next) => {
    const incomingRequestId = c.req.header("x-request-id")?.trim()
    const requestId =
      incomingRequestId && SAFE_REQUEST_ID_RE.test(incomingRequestId)
        ? incomingRequestId
        : crypto.randomUUID()
    const traceId = parseTraceparent(c.req.header("traceparent")) ?? generateTraceId()

    const store: RequestContextStore = {
      requestId,
      traceId,
      dbMs: 0,
      dbCount: 0,
      redisMs: 0,
      embedMs: 0,
      externalMs: 0,
    }

    c.set("requestId", requestId)
    c.set("traceId", traceId)
    c.header("X-Request-Id", requestId)

    const startedAt = performance.now()
    let threw = false
    try {
      await runWithRequestContext(store, () => next())
    } catch (err) {
      threw = true
      throw err
    } finally {
      const durationMs = Math.round(performance.now() - startedAt)
      const status = threw ? 500 : c.res.status
      const matchedRoute = routePath(c as Context<AppEnv, "*", Record<string, never>>)
      const route = matchedRoute && matchedRoute !== "/*" ? matchedRoute : c.req.path
      const dbMs = Math.round(store.dbMs)
      const redisMs = Math.round(store.redisMs)
      const embedMs = Math.round(store.embedMs)
      const externalMs = Math.round(store.externalMs)
      const appMs = Math.max(0, durationMs - dbMs - redisMs - embedMs - externalMs)

      const payload = {
        type: "canonical_request",
        "http.request.method": c.req.method,
        "http.route": route,
        "url.path": c.req.path,
        "http.response.status_code": status,
        duration_ms: durationMs,
        ...(c.get("cacheHit") !== undefined || store.cacheHit !== undefined
          ? { "cache.hit": c.get("cacheHit") ?? store.cacheHit }
          : {}),
        timing: {
          db_ms: dbMs,
          db_count: store.dbCount,
          redis_ms: redisMs,
          embed_ms: embedMs,
          external_ms: externalMs,
          app_ms: appMs,
        },
      }

      const isLowValueProbe =
        status === 200 &&
        (c.req.path === "/healthz" ||
          c.req.path === "/readyz" ||
          c.req.path.startsWith("/api/v1/tiles/"))

      if (status >= 500) logger.error(payload, "request")
      else if (status >= 400 || durationMs > 500) logger.warn(payload, "request")
      else if (isLowValueProbe) logger.debug(payload, "request")
      else logger.info(payload, "request")
    }
  })

  if (env.corsOrigins.length > 0) {
    app.use(
      "*",
      cors({
        origin: env.corsOrigins,
        credentials: true,
        allowHeaders: [
          "Content-Type",
          "Authorization",
          "Idempotency-Key",
          "traceparent",
          "X-Request-Id",
          "X-Anon-Id",
        ],
        exposeHeaders: ["X-Request-Id"],
      }),
    )
  }

  app.use(
    "*",
    secureHeaders({
      crossOriginResourcePolicy: false,
      contentSecurityPolicy: { defaultSrc: ["'none'"] },
      permissionsPolicy: {
        camera: [],
        geolocation: [],
        microphone: [],
        payment: [],
        usb: [],
      },
    }),
  )
  app.use("*", async (c, next) => {
    await next()
    const isPublicMediaOrTile =
      c.req.path.startsWith("/api/v1/media/files/") || c.req.path.startsWith("/api/v1/tiles/")
    c.header("Cross-Origin-Resource-Policy", isPublicMediaOrTile ? "cross-origin" : "same-origin")
  })

  app.use("*", async (c, next) => {
    const isLocalMediaUpload =
      c.req.method === "PUT" && c.req.path.startsWith("/api/v1/media/upload/")
    const maxSize = isLocalMediaUpload ? 5 * 1024 * 1024 : 1024 * 1024
    return bodyLimit({
      maxSize,
      onError: (ctx) =>
        ctx.json(
          buildProblemDetails(413, "Nội dung request quá lớn", {
            code: "PAYLOAD_TOO_LARGE",
            instance: ctx.req.path,
          }),
          413,
          { "Content-Type": "application/problem+json; charset=utf-8" },
        ),
    })(c as Context<AppEnv, string, Record<string, never>>, next)
  })

  app.get("/healthz", (c) => c.json({ status: "ok" }))

  app.get("/readyz", async (c) => {
    try {
      await sql`SELECT 1`.execute(db)
      return c.json({ status: "ok" })
    } catch (error) {
      logger.error({ err: error }, "readyz: DB không trả lời")
      return c.json({ status: "unavailable" }, 503)
    }
  })

  app.route("/api/v1", createApiRouter())

  app.notFound((c) =>
    c.json(
      buildProblemDetails(404, "Không tìm thấy", { code: "NOT_FOUND", instance: c.req.path }),
      404,
      { "Content-Type": "application/problem+json; charset=utf-8" },
    ),
  )

  app.onError((err, c) => {
    const requestId = c.get("requestId")

    if (err instanceof ApiError) {
      const problem = { ...err.problem, instance: c.req.path }
      return c.json(problem, err.status, {
        "Content-Type": "application/problem+json; charset=utf-8",
        ...(requestId ? { "X-Request-Id": requestId } : {}),
      })
    }

    if (err instanceof HTTPException) {
      const response = err.getResponse()

      const headers = new Headers(response.headers)
      if (requestId) headers.set("X-Request-Id", requestId)
      return new Response(response.body, { status: response.status, headers })
    }

    if (isNulByteError(err)) {
      return c.json(
        buildProblemDetails(400, "Dữ liệu chứa ký tự không hợp lệ", {
          code: "INVALID_CHARACTER",
          instance: c.req.path,
        }),
        400,
        { "Content-Type": "application/problem+json; charset=utf-8" },
      )
    }

    logger.error(
      {
        err,
        requestId,
        method: c.req.method,
        path: c.req.path,
      },
      "unhandled error",
    )

    return c.json(
      buildProblemDetails(500, "Có lỗi từ máy chủ, vui lòng thử lại sau.", {
        code: "INTERNAL",
        instance: c.req.path,
      }),
      500,
      {
        "Content-Type": "application/problem+json; charset=utf-8",
        ...(requestId ? { "X-Request-Id": requestId } : {}),
      },
    )
  })

  return app
}

export type App = ReturnType<typeof createApp>
