import { HTTPException } from "hono/http-exception"
import type { ContentfulStatusCode } from "hono/utils/http-status"
import { Prisma } from "../../generated/prisma/client"

const STATUS_TITLES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  413: "Payload Too Large",
  422: "Unprocessable Content",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
}

export interface ProblemDetails {
  type: string
  title: string
  status: number
  detail: string
  instance?: string
  code?: string
  /** Extension tương thích ngược với client/test đọc `body.message`. */
  message: string
}

export function buildProblemDetails(
  status: number,
  detail: string,
  opts?: { code?: string; instance?: string },
): ProblemDetails {
  const slug = (opts?.code ?? `http-${status}`).toLowerCase().replace(/[^a-z0-9-]+/g, "-")
  return {
    type: `https://rendez.local/problems/${slug}`,
    title: STATUS_TITLES[status] ?? "Error",
    status,
    detail,
    ...(opts?.instance ? { instance: opts.instance } : {}),
    ...(opts?.code ? { code: opts.code } : {}),
    message: detail,
  }
}

export class ApiError extends HTTPException {
  readonly problem: ProblemDetails

  constructor(status: ContentfulStatusCode, message: string, code?: string) {
    const problem = buildProblemDetails(status, message, { code })
    super(status, {
      res: new Response(JSON.stringify(problem), {
        status,
        headers: { "Content-Type": "application/problem+json; charset=utf-8" },
      }),
    })
    this.problem = problem
  }
}

export function isNulByteError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false
  const meta = (error as { meta?: unknown }).meta
  if (typeof meta !== "object" || meta === null) return false
  const adapter = (meta as { driverAdapterError?: unknown }).driverAdapterError
  if (typeof adapter !== "object" || adapter === null) return false
  const cause = (adapter as { cause?: unknown }).cause
  if (typeof cause !== "object" || cause === null) return false
  return (cause as { originalCode?: unknown }).originalCode === "22021"
}

/**
 * Vi phạm unique constraint (P2002) — dùng class chính thức của Prisma thay vì
 * tự kiểm `"code" in error` kiểu duck-typing (trước đây rooms.ts và
 * suggestions-job.ts mỗi nơi viết một bản, dễ lệch nhau).
 */
export function isUniqueViolation(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
}
