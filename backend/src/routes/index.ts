import { Hono } from "hono"
import { createMiddleware } from "hono/factory"
import { z } from "zod"
import type { AppEnv } from "../app"
import { ApiError } from "../lib/errors"
import { rateLimit } from "../lib/rate-limit"
import { auth } from "../lib/auth"
import { recordAuthFailure, recordRequest } from "../lib/metrics"
import { createAuthRouter } from "./auth"
import { createPlacesRouter } from "./places"
import { createUsersRouter } from "./users"
import { createPostsRouter } from "./posts"
import { createNotificationsRouter } from "./notifications"
import { createReviewsRouter } from "./reviews"
import { createCollectionsRouter } from "./collections"
import { createRoomsRouter } from "./rooms"
import { createMediaRouter } from "./media"
import { createTilesRouter } from "./tiles"
import { createOgRouter } from "./og"
import { createEventsRouter } from "./events"
import { createAdminRouter } from "./admin"
import { createLocationRouter } from "./location"
import { createSubmissionsRouter } from "./submissions"

const authSignupSchema = z.object({
  name: z.string().trim().min(2).max(40),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(128),
  handle: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/, "Handle chỉ gồm chữ thường, số và gạch dưới")
    .optional(),
  acceptTerms: z.literal(true, {
    message: "Bạn cần đồng ý với Điều khoản sử dụng để đăng ký tài khoản",
  }),
})

const authSigninSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(128),
})

const authGatewayRateLimit = rateLimit({
  scope: "auth-gateway",
  limit: 60,
  windowSeconds: 60,
})

const authSignupValidation = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.method !== "POST") {
    await next()
    return
  }
  const path = c.req.path
  const isSignup = path.endsWith("/auth/sign-up/email")
  const isSignin = path.endsWith("/auth/sign-in/email")
  if (!isSignup && !isSignin) {
    await next()
    return
  }
  const raw = await c.req.raw
    .clone()
    .json()
    .catch(() => null)
  const parsed = isSignup ? authSignupSchema.safeParse(raw) : authSigninSchema.safeParse(raw)
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
  }
  await next()
})

function normalizeRoutePath(path: string): string {
  const stripped = path.replace(/^\/api\/v1/u, "") || "/"
  const segments = stripped
    .split("/")
    .map((segment) =>
      segment.length > 0 &&
      (/\d/u.test(segment) ||
        /^[0-9a-f-]{36}$/iu.test(segment) ||
        /^[a-z0-9]+(?:-[a-z0-9]+)+$/u.test(segment))
        ? ":id"
        : segment,
    )
  return segments.join("/")
}

export function createApiRouter() {
  const api = new Hono<AppEnv>()

  api.use(
    "*",
    createMiddleware<AppEnv>(async (c, next) => {
      const startedAt = performance.now()
      try {
        await next()
      } finally {
        const matched = c.req.routePath
        const route = `${c.req.method} ${
          matched && matched !== "*" ? matched : normalizeRoutePath(c.req.path)
        }`
        recordRequest(
          route,
          Math.round(performance.now() - startedAt),
          c.get("cacheHit") ?? false,
          c.res.status,
        )
        if (c.req.path.includes("/auth/sign-in") && c.res.status >= 400 && c.res.status < 500) {
          recordAuthFailure()
        }
      }
    }),
  )

  api.get("/healthz", (c) => c.json({ status: "ok" }))

  api.route("/", createAuthRouter())

  api.use("/auth/*", authGatewayRateLimit, authSignupValidation)

  api.all("/auth/*", (c) => auth.handler(c.req.raw))

  api.route("/", createPlacesRouter())

  api.route("/", createUsersRouter())

  api.route("/", createPostsRouter())

  api.route("/", createNotificationsRouter())

  api.route("/", createReviewsRouter())

  api.route("/", createCollectionsRouter())

  api.route("/", createRoomsRouter())

  api.route("/", createMediaRouter())

  api.route("/", createTilesRouter())

  api.route("/", createOgRouter())

  api.route("/", createEventsRouter())

  api.route("/", createAdminRouter())

  api.route("/", createLocationRouter())

  api.route("/", createSubmissionsRouter())

  return api
}
