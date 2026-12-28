const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"]

export function safeRedirectPath(raw: string | null | undefined): string | null {
  if (!raw) return null
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null

  if (
    [...raw].some((char) => {
      const code = char.charCodeAt(0)
      return code <= 0x1f || code === 0x7f
    })
  ) {
    return null
  }
  if (
    AUTH_PATHS.some(
      (path) => raw === path || raw.startsWith(`${path}?`) || raw.startsWith(`${path}/`),
    )
  ) {
    return null
  }
  return raw
}
