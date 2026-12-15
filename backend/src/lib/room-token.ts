import type { Context } from "hono"
import { deleteCookie, getCookie, setCookie } from "hono/cookie"
import { createHmac, randomBytes } from "node:crypto"
import { env } from "../env"

export const ROOM_TOKEN_TTL_SECONDS = 24 * 60 * 60

export function roomCookieName(code: string): string {
  return `rendez_room_${code}`
}

function roomCookiePath(code: string): string {
  return `/api/v1/rooms/${code}`
}

export function issueRoomToken(): string {
  return randomBytes(32).toString("base64url")
}

export function hashRoomToken(rawToken: string): string {
  return createHmac("sha256", env.BETTER_AUTH_SECRET).update(rawToken).digest("hex")
}

export function readRoomToken(c: Context, code: string): string | undefined {
  return getCookie(c, roomCookieName(code))
}

export function setRoomTokenCookie(c: Context, code: string, rawToken: string): void {
  setCookie(c, roomCookieName(code), rawToken, {
    httpOnly: true,
    sameSite: "Lax",
    path: roomCookiePath(code),
    maxAge: ROOM_TOKEN_TTL_SECONDS,
    secure: env.NODE_ENV === "production",
  })
}

export function clearRoomTokenCookie(c: Context, code: string): void {
  deleteCookie(c, roomCookieName(code), { path: roomCookiePath(code) })
}
