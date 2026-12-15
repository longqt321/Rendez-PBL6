import { Hono } from "hono"
import { createMiddleware } from "hono/factory"
import type { AppEnv } from "../app"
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
