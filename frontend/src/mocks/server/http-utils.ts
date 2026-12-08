import { AxiosError, AxiosHeaders, CanceledError } from "axios"
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios"
import { resolveScenario } from "../scenarios"
import { env } from "@/lib/env"
import {
  MAX_PROFILE_BIO_LENGTH,
  MAX_PROFILE_LOCATION_LENGTH,
  MAX_PROFILE_NAME_LENGTH,
} from "@rendez/schema"
import { db } from "./db-core"

export const RESPONSE_DELAY_MS = 320

/**
 * Kịch bản lỗi đọc MỘT LẦN lúc khởi tạo module (`VITE_MOCK_SCENARIO`).
 * Đổi giá trị cần restart dev server — đủ dùng cho việc thử UI, và tránh phải
 * đọc biến môi trường trên mỗi request.
 */
export const scenario = resolveScenario(env.mockScenario)

declare global {
  interface Window {
    __setMockScenario?: (name: string) => void
  }
}

// Cho phép E2E / dev test ghi đè kịch bản động trên window mà không cần restart server
if (typeof window !== "undefined") {
  window.__setMockScenario = (name: string) => {
    Object.assign(scenario, resolveScenario(name))
  }
}

/** Route GET trả danh sách — dùng để áp kịch bản `empty`. */
export const LIST_ROUTES: readonly RegExp[] = [
  /^\/places$/,
  /^\/places\/daily-picks$/,
  /^\/places\/recommended$/,
  /^\/posts$/,
  /^\/notifications$/,
  /^\/users$/,
  /^\/users\/[^/]+\/posts$/,
  /^\/users\/[^/]+\/collections$/,
  /^\/collections$/,
  /^\/places\/[^/]+\/reviews$/,
  /^\/places\/[^/]+\/posts$/,
]

export function wait(ms: number, config: InternalAxiosRequestConfig): Promise<void> {
  return new Promise((resolve, reject) => {
    const signal = config.signal
    if (signal?.aborted) {
      reject(new CanceledError(undefined, config))
      return
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener?.("abort", onAbort)
      resolve()
    }, ms)

    function onAbort() {
      clearTimeout(timer)
      signal?.removeEventListener?.("abort", onAbort)
      reject(new CanceledError(undefined, config))
    }

    signal?.addEventListener?.("abort", onAbort)
  })
}

export function ok<T>(config: InternalAxiosRequestConfig, data: T): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  }
}

/** 201 cho `POST /register` — giữ đúng mã trạng thái của backend thật. */
export function created<T>(config: InternalAxiosRequestConfig, data: T): AxiosResponse<T> {
  return { ...ok(config, data), status: 201, statusText: "Created" }
}

export function notFound(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    data: { detail: message },
    status: 404,
    statusText: "Not Found",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

export function badRequest(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    data: { detail: message },
    status: 400,
    statusText: "Bad Request",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

export function forbidden(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_FORBIDDEN", config, undefined, {
    data: { detail: message },
    status: 403,
    statusText: "Forbidden",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

/** 409 — trùng email/handle khi đăng ký (khớp backend thật). */
export function conflict(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    data: { detail: message },
    status: 409,
    statusText: "Conflict",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

export function unauthorized(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
    data: { detail: message },
    status: 401,
    statusText: "Unauthorized",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

/** Lỗi máy chủ 500 — dùng cho kịch bản `server-error`. */
export function serverError(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_BAD_RESPONSE", config, undefined, {
    data: { detail: message },
    status: 500,
    statusText: "Internal Server Error",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

/** Lỗi mạng (status 0, không response) — dùng cho kịch bản `offline`. */
export function networkError(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, AxiosError.ERR_NETWORK, config)
}

/** 503 — tính năng chưa được cấu hình phía server (kịch bản `media-unavailable`). */
export function serviceUnavailable(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(message, "ERR_BAD_RESPONSE", config, undefined, {
    data: { detail: message },
    status: 503,
    statusText: "Service Unavailable",
    headers: new AxiosHeaders({ "content-type": "application/json" }),
    config,
  })
}

export function parseBody<T>(config: InternalAxiosRequestConfig): T {
  const raw: unknown = config.data
  if (typeof raw !== "string" || raw.length === 0) return {} as T
  return JSON.parse(raw) as T
}

export function query(config: InternalAxiosRequestConfig): Record<string, string> {
  const params = (config.params ?? {}) as Record<string, unknown>
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") result[key] = value
    else if (typeof value === "number" || typeof value === "boolean") result[key] = String(value)
  }
  return result
}

/**
 * `PATCH /me` — cập nhật hồ sơ.
 *
 * Validate trùng quy tắc của form `/settings` (dùng chung `lib/constants`).
 * Chỉ nhận đúng các trường trong hợp đồng; trường lạ bị bỏ qua để client không
 * thể ghi đè dữ liệu server không cho sửa.
 */
/** Ảnh hồ sơ: `null` = xoá, chuỗi = URL mới, khác = 400 — khớp hợp đồng `PATCH /me`. */
export function normalizeProfileImageUrl(
  value: unknown,
  config: InternalAxiosRequestConfig,
): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value === "string" && value.length > 0) return value
  badRequest(config, "URL ảnh không hợp lệ")
}

export function updateMe(config: InternalAxiosRequestConfig): typeof db.me {
  const body = parseBody<Record<string, unknown>>(config)
  const name = typeof body.name === "string" ? body.name.trim() : ""
  const bio = typeof body.bio === "string" ? body.bio.trim() : ""
  const location = typeof body.location === "string" ? body.location.trim() : ""
  const privateProfile = body.privateProfile

  if (name.length < 2) badRequest(config, "Tên cần ít nhất 2 ký tự")
  if (name.length > MAX_PROFILE_NAME_LENGTH) {
    badRequest(config, `Tên tối đa ${MAX_PROFILE_NAME_LENGTH} ký tự`)
  }
  if (bio.length > MAX_PROFILE_BIO_LENGTH) {
    badRequest(config, `Giới thiệu tối đa ${MAX_PROFILE_BIO_LENGTH} ký tự`)
  }
  if (location.length > MAX_PROFILE_LOCATION_LENGTH) {
    badRequest(config, `Địa điểm tối đa ${MAX_PROFILE_LOCATION_LENGTH} ký tự`)
  }
  if (typeof privateProfile !== "boolean") {
    badRequest(config, "Trường riêng tư phải là boolean")
  }

  // Ảnh hồ sơ: `null` = xoá, bỏ trống = giữ nguyên. Mock không kiểm prefix R2
  // (không có bucket thật) nhưng vẫn giữ đúng kiểu dữ liệu của hợp đồng.
  const avatarUrl = normalizeProfileImageUrl(body.avatarUrl, config)
  const coverUrl = normalizeProfileImageUrl(body.coverUrl, config)

  db.me = {
    ...db.me,
    name,
    bio,
    location,
    privateProfile,
    ...(avatarUrl !== undefined ? { avatarUrl } : {}),
    ...(coverUrl !== undefined ? { coverUrl } : {}),
  }
  db.users[db.me.id] = { ...db.me }
  return { ...db.me }
}

export {
  ROOM_CODE_ALPHABET,
  VALID_ROOM_CATEGORIES,
  applyMockProposalToFilter,
  describeMockProposal,
  emptyRoomFilter,
  generateRoomCode,
  hasMockFilterConstraint,
  normalizeMockProposalValue,
  removeMockFilterConstraint,
  resolveMockRoomActor,
  toRoomDto,
  toggleMockFilterConstraint,
} from "./room-helpers"

export type Handler = (config: InternalAxiosRequestConfig, params: string[]) => unknown
export interface Route {
  method: string
  pattern: RegExp
  handler: Handler
  /** Mã trạng thái trả về — mặc định 200 (201 dùng `created`). */
  status?: 201
}

/**
 * Bộ đếm request của mock cho trang `/system` (demo vận hành). Đây là số liệu
 * CỦA PHIÊN mock — không phải số liệu backend thật; trang ghi rõ điều đó.
 */
export const mockMetrics = {
  startedAt: Date.now(),
  routes: new Map<string, number>(),
}

export function recordMockMetric(method: string, path: string): void {
  const key = `${method.toUpperCase()} ${path}`
  mockMetrics.routes.set(key, (mockMetrics.routes.get(key) ?? 0) + 1)
}
