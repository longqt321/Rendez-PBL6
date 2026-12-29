const CHUNK_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
  /ChunkLoadError/i,
  /Unable to preload CSS/i,
]

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error && typeof error === "object" && "message" in error
          ? typeof (error as { message?: unknown }).message === "string"
            ? ((error as { message?: unknown }).message as string)
            : ""
          : ""
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message))
}

const RELOAD_GUARD_KEY = "rendez-chunk-reload-at"
const RELOAD_GUARD_MS = 15_000

export function reloadOnceForChunkError(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) ?? "0")
    if (Date.now() - last < RELOAD_GUARD_MS) return false
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

export function installPreloadErrorHandler(): void {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault()
    reloadOnceForChunkError()
  })
}

export function installServiceWorkerUpdateReload(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  if (!navigator.serviceWorker.controller) return
  let reloading = false
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) return
    reloading = true
    reloadOnceForChunkError()
  })
}
