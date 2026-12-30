import { randomBytes } from "node:crypto"
import { Hono } from "hono"
import { z } from "zod"
import { isAPIError } from "better-auth/api"
import {
  onboardingCompleteInputSchema,
  updateMeInputSchema,
  validateProfileImageUrl,
  type ProfileMediaFolder,
} from "@rendez/schema"
import type { AppEnv } from "../app"
import { auth, verifyEmailCallbackUrl } from "../lib/auth"
import { deleteLocalMediaForUser, localMediaBaseUrl } from "../lib/media-storage"
import { ApiError } from "../lib/errors"
import { logger } from "../lib/logger"
import { recordAuditLogSafe } from "../lib/audit-log"
import { prisma } from "../lib/prisma"
import { clientIp, rateLimit } from "../lib/rate-limit"
import { findProfileById } from "../lib/users"
import { requireAuth } from "../lib/session"
import { noStore } from "../lib/http-cache"
import { buildTastePrefsRecord, tasteToJson } from "../lib/taste-profile"

const handleSchema = z
  .string()
  .min(3)
  .max(30)
  .regex(/^[a-z0-9_]+$/, "Handle chỉ gồm chữ thường, số và gạch dưới")

const registerInputSchema = z.object({
  name: z.string().trim().min(2).max(40),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(128),
  handle: handleSchema.optional(),
  acceptTerms: z.literal(true, {
    message: "Bạn cần đồng ý với Điều khoản sử dụng để đăng ký tài khoản",
  }),
})

const loginInputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(128),
})

function mapAuthError(error: unknown): never {
  if (!isAPIError(error)) throw error

  const message = error.body?.message
  if (error.statusCode === 403 && message && /not verified/i.test(message)) {
    throw new ApiError(
      403,
      "Email chưa được xác thực. Hãy mở link trong email xác thực (kiểm tra cả mục spam) rồi đăng nhập lại.",
    )
  }
  if (error.statusCode === 401 || error.statusCode === 403) {
    throw new ApiError(401, "Email hoặc mật khẩu không đúng")
  }
  if (error.statusCode === 422 || error.statusCode === 400) {
    if (message && /exist/i.test(message)) throw new ApiError(409, "Email đã được sử dụng")
    throw new ApiError(400, "Dữ liệu đăng ký không hợp lệ")
  }
  throw error
}

async function buildProfile(userId: string, viewerId: string | null) {
  const profile = await findProfileById(userId, viewerId)
  if (!profile) throw new ApiError(401, "Chưa đăng nhập")
  return profile
}

async function assertHandleAvailable(handle: string) {
  const taken = await prisma.user.findFirst({
    where: { handle: { equals: handle, mode: "insensitive" } },
    select: { id: true },
  })
  if (taken) throw new ApiError(409, "Handle đã được sử dụng")
}

function baseHandleFrom(name: string, email: string): string {
  const normalizedName = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  const localPart =
    email
      .split("@")[0]
      ?.toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_") ?? ""
  const base = (normalizedName.length >= 3 ? normalizedName : localPart).slice(0, 24) || "user"
  return base.length >= 3 ? base : `${base}_dn`
}

async function generateUniqueHandle(name: string, email: string): Promise<string> {
  const base = baseHandleFrom(name, email)
  let candidate = base
  for (let suffix = 1; suffix <= 50; suffix += 1) {
    const existing = await prisma.user.findUnique({
      where: { handle: candidate },
      select: { id: true },
    })
    if (!existing) return candidate
    candidate = `${base.slice(0, 26)}_${suffix}`
  }
  return `${base.slice(0, 22)}_${randomBytes(4).toString("hex").slice(0, 6)}`
}

async function assertActiveUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { deletedAt: true, bannedAt: true },
  })
  if (!user || user.deletedAt) {
    await prisma.session.deleteMany({ where: { userId } })
    throw new ApiError(401, "Email hoặc mật khẩu không đúng")
  }
  if (user.bannedAt) {
    await prisma.session.deleteMany({ where: { userId } })
    throw new ApiError(403, "Tài khoản đã bị tạm khoá")
  }
}

function validateProfileImages(
  userId: string,
  urls: { url: string | null | undefined; folder: ProfileMediaFolder }[],
): void {
  const publicBaseUrl = localMediaBaseUrl()

  for (const { url, folder } of urls) {
    const result = validateProfileImageUrl(url, {
      userId,
      folder,
      publicBaseUrl,
    })
    if (!result.ok) throw new ApiError(400, result.message)
  }
}

export function createAuthRouter() {
  const router = new Hono<AppEnv>()

  router.get("/me", requireAuth, async (c) => {
    return noStore(c, await buildProfile(c.get("userId"), c.get("userId")))
  })

  router.get("/onboarding/status", requireAuth, async (c) => {
    const user = await prisma.user.findUnique({
      where: { id: c.get("userId") },
      select: { onboardingCompletedAt: true },
    })
    return noStore(c, { onboardingCompleted: user?.onboardingCompletedAt != null })
  })

  router.post(
    "/onboarding/complete",
    requireAuth,
    rateLimit({ scope: "onboarding-complete", limit: 10, windowSeconds: 60, byUser: true }),
    async (c) => {
      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = onboardingCompleteInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(
          400,
          parsed.error.issues[0]?.message ?? "Dữ liệu onboarding không hợp lệ",
        )
      }
      const userId = c.get("userId")
      const taste = buildTastePrefsRecord({
        vibes: parsed.data.vibes,
        priceLevel: parsed.data.priceLevel,
        districts: parsed.data.districts,
        needs: parsed.data.needs,
        timeSlots: parsed.data.timeSlots,
        amenities: parsed.data.amenities,
        companions: parsed.data.companions,
        updatedAt: new Date().toISOString(),
      })
      const updated = await prisma.user.updateMany({
        where: { id: userId, onboardingCompletedAt: null },
        data: {
          tastePrefs: tasteToJson(taste),
          onboardingCompletedAt: new Date(),
        },
      })
      if (updated.count === 0) {
        throw new ApiError(409, "Bạn đã hoàn thành onboarding")
      }
      return noStore(c, { onboardingCompleted: true })
    },
  )

  router.patch("/me", requireAuth, async (c) => {
    const raw = await c.req.json<unknown>().catch(() => null)
    const parsed = updateMeInputSchema.safeParse(raw)
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
    }

    const userId = c.get("userId")
    validateProfileImages(userId, [
      { url: parsed.data.avatarUrl, folder: "avatars" },
      { url: parsed.data.coverUrl, folder: "covers" },
    ])
    await prisma.user.update({ where: { id: userId }, data: parsed.data })
    return noStore(c, await buildProfile(userId, userId))
  })

  router.post(
    "/session",
    rateLimit({ scope: "auth-session", limit: 20, windowSeconds: 60 }),
    async (c) => {
      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = loginInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, "Cần email và mật khẩu để đăng nhập")
      }

      try {
        const { headers, response } = await auth.api.signInEmail({
          body: parsed.data,
          headers: c.req.raw.headers,
          returnHeaders: true,
        })
        const userId = (response as { user?: { id?: string } } | null)?.user?.id
        if (!userId) throw new ApiError(401, "Email hoặc mật khẩu không đúng")

        await assertActiveUser(userId)

        const profile = await buildProfile(userId, userId)
        const result = c.json(profile)
        for (const cookie of headers.getSetCookie()) result.headers.append("Set-Cookie", cookie)
        return result
      } catch (error) {
        const ip = clientIp(c.req.raw.headers, c.env?.remoteAddress)
        void recordAuditLogSafe({
          action: "auth.login_failed",
          entity: "auth",
          meta: {
            email: parsed.data.email,
            reason: error instanceof ApiError ? error.message : "invalid_credentials",
          },
          ip: ip === "unknown" ? null : ip,
        })
        if (error instanceof ApiError) throw error
        mapAuthError(error)
      }
    },
  )

  router.delete("/session", requireAuth, async (c) => {
    try {
      await auth.api.signOut({ headers: c.req.raw.headers })
    } catch (err) {
      logger.debug({ err }, "signOut thất bại")
    }
    return c.json({ loggedOut: true })
  })

  router.get("/auth/providers", (c) => {
    const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
    return c.json({
      providers: googleEnabled ? ["google"] : [],
    })
  })

  router.delete("/me", requireAuth, async (c) => {
    const userId = c.get("userId")
    const now = new Date()
    const scrambledHandle = `deleted_${userId.slice(0, 8)}_${Date.now()}`
    const scrambledEmail = `deleted_${userId.slice(0, 8)}_${Date.now()}@deleted.rendez.vn`

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          deletedAt: now,
          handle: scrambledHandle,
          email: scrambledEmail,
          name: "Người dùng đã xoá",
          bio: "",
          avatarUrl: null,
          coverUrl: null,
        },
      })
      await tx.post.updateMany({
        where: { authorId: userId, deletedAt: null },
        data: { deletedAt: now },
      })
      await tx.review.updateMany({
        where: { authorId: userId, deletedAt: null },
        data: { deletedAt: now },
      })
      await tx.collection.updateMany({
        where: { ownerId: userId, deletedAt: null },
        data: { deletedAt: now },
      })
      await tx.notification.deleteMany({ where: { userId } })
      await tx.placeReport.deleteMany({ where: { reporterId: userId } })
      await tx.reviewHelpfulVote.deleteMany({ where: { userId } })
      await tx.postLike.deleteMany({ where: { userId } })
      await tx.postSave.deleteMany({ where: { userId } })
      await tx.commentLike.deleteMany({ where: { userId } })
      await tx.collectionLike.deleteMany({ where: { userId } })
      await tx.follow.deleteMany({
        where: { OR: [{ followerId: userId }, { followingId: userId }] },
      })
      await tx.roomMember.deleteMany({ where: { userId } })
      await tx.session.deleteMany({ where: { userId } })
      await tx.account.deleteMany({ where: { userId } })
    })
    await deleteLocalMediaForUser(userId).catch((err) => {
      logger.warn({ err, userId }, "Xoá media tài khoản thất bại")
    })

    return c.json({ deleted: true })
  })

  router.post(
    "/register",
    rateLimit({ scope: "auth-register", limit: 20, windowSeconds: 60 }),
    async (c) => {
      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = registerInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
      }
      const handle =
        parsed.data.handle ?? (await generateUniqueHandle(parsed.data.name, parsed.data.email))
      const signUpFields = {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        handle,
      }
      if (parsed.data.handle) await assertHandleAvailable(handle)

      try {
        const { headers, response } = await auth.api.signUpEmail({
          body: {
            ...signUpFields,

            callbackURL: verifyEmailCallbackUrl(),
          },
          headers: c.req.raw.headers,
          returnHeaders: true,
        })
        const result = response as { token?: string | null; user?: { id?: string } } | null
        const userId = result?.user?.id
        if (!userId) throw new ApiError(500, "Không tạo được tài khoản")

        if (result?.token == null) {
          return c.json({ requiresVerification: true } as const, 201)
        }

        const profile = await buildProfile(userId, userId)
        const sessionResult = c.json(profile, 201)
        for (const cookie of headers.getSetCookie()) {
          sessionResult.headers.append("Set-Cookie", cookie)
        }
        return sessionResult
      } catch (error) {
        if (error instanceof ApiError) throw error

        if (isAPIError(error) && error.statusCode === 422) {
          await assertHandleAvailable(handle)
        }
        mapAuthError(error)
      }
    },
  )

  return router
}

export { buildProfile }
