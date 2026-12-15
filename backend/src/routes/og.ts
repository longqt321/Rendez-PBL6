import { Hono } from "hono"
import type { Context } from "hono"
import type { AppEnv } from "../app"
import { SLUG_ID_RE, requireUuid } from "../lib/cursor"
import { ApiError } from "../lib/errors"
import { type OgMeta, notFoundOgMeta, placeOgMeta, postOgMeta, renderOgHtml } from "../lib/og"
import { findPublicPlaceWithVersion } from "../lib/places"
import { findPost } from "../lib/posts"

const CACHE_SECONDS = 600

const NOT_FOUND_CACHE_SECONDS = 60

async function ogResponse(c: Context<AppEnv>, meta: OgMeta, status: 200 | 404): Promise<Response> {
  const maxAge = status === 200 ? CACHE_SECONDS : NOT_FOUND_CACHE_SECONDS
  return c.html(await renderOgHtml(meta), status, { "Cache-Control": `public, max-age=${maxAge}` })
}

export function createOgRouter() {
  const router = new Hono<AppEnv>()

  router.get("/og/place/:id", async (c) => {
    const id = c.req.param("id")
    const path = `/discover/${id}`
    if (!SLUG_ID_RE.test(id)) return ogResponse(c, notFoundOgMeta(path), 404)

    const found = await findPublicPlaceWithVersion(id)
    if (!found) return ogResponse(c, notFoundOgMeta(path), 404)

    const version = Math.floor(found.updatedAt.getTime() / 1000)

    return ogResponse(c, placeOgMeta(found.place, version), 200)
  })

  router.get("/og/post/:id", async (c) => {
    const rawId = c.req.param("id")
    const path = `/post/${rawId}`

    let id: string
    try {
      id = requireUuid(rawId, "Không tìm thấy bài đăng")
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      return ogResponse(c, notFoundOgMeta(path), 404)
    }

    const post = await findPost(id, null)
    if (!post) return ogResponse(c, notFoundOgMeta(path), 404)

    const version = Math.floor(new Date(post.createdAt).getTime() / 1000)
    return ogResponse(c, postOgMeta(post, version), 200)
  })

  return router
}
