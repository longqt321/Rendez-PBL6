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

const ACTIVE_ROOM_COOKIE = "rendez_active_room"

interface ActiveRoomCookie {
  code: string
  token: string
}

export function readActiveRoomCookie(c: Context): ActiveRoomCookie | undefined {
  const raw = getCookie(c, ACTIVE_ROOM_COOKIE)
  if (!raw) return undefined
  const index = raw.indexOf(":")
  if (index <= 0) return undefined
  const code = raw.slice(0, index)
  const token = raw.slice(index + 1)
  if (!code || !token) return undefined
  return { code, token }
}

export function setActiveRoomCookie(c: Context, code: string, token: string): void {
  setCookie(c, ACTIVE_ROOM_COOKIE, `${code}:${token}`, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/api/v1",
    maxAge: ROOM_TOKEN_TTL_SECONDS,
    secure: env.NODE_ENV === "production",
  })
}

export function clearActiveRoomCookie(c: Context): void {
  deleteCookie(c, ACTIVE_ROOM_COOKIE, { path: "/api/v1" })
}
