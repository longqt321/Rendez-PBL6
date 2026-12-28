import { Hono } from "hono"
import { z } from "zod"
import { MAX_MEDIA_FILE_SIZE } from "@rendez/schema"
import type { AppEnv } from "../app"
import { ApiError } from "../lib/errors"
import {
  buildObjectKey,
  contentTypeForFilename,
  extensionForContentType,
  readLocalMedia,
  saveLocalMedia,
  signLocalUploadUrl,
  verifyLocalUploadSignature,
} from "../lib/media-storage"
import { rateLimit } from "../lib/rate-limit"
import { requireAuth } from "../lib/session"

const FOLDERS = ["posts", "places", "avatars", "covers"] as const
const FOLDER_SET = new Set<string>(FOLDERS)
const SAFE_FILENAME_RE = /^[0-9a-f-]{8,64}\.(jpg|jpeg|png|webp|avif)$/i
const SAFE_USER_ID_RE = /^[0-9a-f-]{8,64}$/i

const mediaInputSchema = z.object({
  folder: z.enum(FOLDERS),
  contentType: z.string().min(1),
  contentLength: z
    .number()
    .int()
    .positive()
    .max(MAX_MEDIA_FILE_SIZE, "Kích thước ảnh tối đa 5MB")
    .optional(),
  size: z
    .number()
    .int()
    .positive()
    .max(MAX_MEDIA_FILE_SIZE, "Kích thước ảnh tối đa 5MB")
    .optional(),
})

const UPLOAD_TTL_SECONDS = 600

export function createMediaRouter() {
  const router = new Hono<AppEnv>()

  router.post(
    "/media",
    requireAuth,

    rateLimit({ scope: "media", limit: 60, windowSeconds: 3600, byUser: true }),
    async (c) => {
      const raw = await c.req.json<unknown>().catch(() => null)
      const parsed = mediaInputSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(400, parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ")
      }

      const contentLength = parsed.data.contentLength ?? parsed.data.size
      if (contentLength !== undefined && contentLength > MAX_MEDIA_FILE_SIZE) {
        throw new ApiError(400, "Kích thước ảnh tối đa 5MB")
      }

      const extension = extensionForContentType(parsed.data.contentType)
      if (!extension) {
        throw new ApiError(400, "Chỉ nhận ảnh JPEG, PNG, WebP hoặc AVIF")
      }

      const userId = c.get("userId")
      const key = buildObjectKey(parsed.data.folder, userId, extension)
      const localTicket = signLocalUploadUrl({
        key,
        contentType: parsed.data.contentType,
        expiresInSeconds: UPLOAD_TTL_SECONDS,
        ...(contentLength !== undefined ? { size: contentLength } : {}),
      })

      return c.json(
        {
          uploadUrl: localTicket.uploadUrl,
          publicUrl: localTicket.publicUrl,
          key,
          expiresAt: localTicket.expiresAt,
          headers: {
            "Content-Type": parsed.data.contentType,
            ...(contentLength !== undefined ? { "Content-Length": String(contentLength) } : {}),
          },
        },
        201,
      )
    },
  )

  router.put(
    "/media/upload/:folder/:userId/:filename",
    rateLimit({ scope: "media-upload-put", limit: 120, windowSeconds: 60 }),
    async (c) => {
      const folder = c.req.param("folder")
      const userId = c.req.param("userId")
      const filename = c.req.param("filename")
      if (
        !FOLDER_SET.has(folder) ||
        !SAFE_USER_ID_RE.test(userId) ||
        !SAFE_FILENAME_RE.test(filename)
      ) {
        throw new ApiError(400, "Đường dẫn tải ảnh không hợp lệ")
      }

      const key = `${folder}/${userId}/${filename}`
      const contentType = c.req.query("contentType") ?? ""
      const expires = c.req.query("expires")
      const sig = c.req.query("sig")
      const size = c.req.query("size")

      if (!verifyLocalUploadSignature({ key, contentType, expires, sig, size })) {
        throw new ApiError(403, "Liên kết tải ảnh không hợp lệ hoặc đã hết hạn")
      }

      const signedSize = size ? Number(size) : null
      const declaredLength = Number(c.req.header("content-length") ?? "")
      const maxBytes =
        signedSize !== null && Number.isFinite(signedSize) && signedSize > 0
          ? Math.min(signedSize, MAX_MEDIA_FILE_SIZE)
          : MAX_MEDIA_FILE_SIZE
      if (
        (signedSize !== null && (!Number.isInteger(signedSize) || signedSize <= 0)) ||
        (Number.isFinite(declaredLength) && declaredLength > maxBytes)
      ) {
        throw new ApiError(400, "Kích thước ảnh vượt quá giới hạn cho phép")
      }

      const headerType = c.req.header("content-type")?.split(";")[0]?.trim()
      if (!headerType || headerType !== contentType || !extensionForContentType(headerType)) {
        throw new ApiError(400, "Định dạng ảnh không khớp")
      }

      const buf = await c.req.arrayBuffer()
      if (buf.byteLength === 0 || buf.byteLength > maxBytes) {
        throw new ApiError(400, "Kích thước ảnh vượt quá giới hạn cho phép")
      }

      const rawBytes = new Uint8Array(buf)
      let sanitized: Uint8Array
      try {
        const sharpMod = await import("sharp")
        const sharp = sharpMod.default
        const img = sharp(rawBytes, { failOn: "error" }).rotate()
        const meta = await img.metadata()
        if (!meta.format || !["jpeg", "png", "webp", "avif", "gif"].includes(meta.format)) {
          throw new Error("Unsupported image signature")
        }
        if (headerType === "image/png") {
          sanitized = new Uint8Array(await img.png().toBuffer())
        } else if (headerType === "image/webp") {
          sanitized = new Uint8Array(await img.webp({ quality: 88 }).toBuffer())
        } else if (headerType === "image/avif") {
          sanitized = new Uint8Array(await img.avif({ quality: 60 }).toBuffer())
        } else {
          sanitized = new Uint8Array(await img.jpeg({ quality: 88 }).toBuffer())
        }
      } catch {
        throw new ApiError(400, "Nội dung tệp không phải ảnh hợp lệ")
      }
      if (sanitized.byteLength > MAX_MEDIA_FILE_SIZE) {
        throw new ApiError(400, "Kích thước ảnh vượt quá giới hạn cho phép")
      }

      await saveLocalMedia(key, sanitized)
      return c.json({ ok: true, key }, 200)
    },
  )

  router.get("/media/files/:folder/:userId/:filename", async (c) => {
    const folder = c.req.param("folder")
    const userId = c.req.param("userId")
    const filename = c.req.param("filename")
    if (
      !FOLDER_SET.has(folder) ||
      !SAFE_USER_ID_RE.test(userId) ||
      !SAFE_FILENAME_RE.test(filename)
    ) {
      throw new ApiError(404, "Không tìm thấy ảnh")
    }

    const key = `${folder}/${userId}/${filename}`
    const bytes = await readLocalMedia(key)
    if (!bytes) {
      throw new ApiError(404, "Không tìm thấy ảnh")
    }

    const body = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": contentTypeForFilename(filename),
        "Cache-Control": "public, max-age=31536000, immutable",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    })
  })

  return router
}
