import { useCallback, useEffect, useState } from "react"

export const RECENT_SEARCHES_KEY = "rendez_recent_searches"
const LEGACY_RECENT_SEARCHES_KEY = "recent-searches"
const RECENT_SEARCHES_EVENT = "rendez:recent-searches-change"
const MAX_RECENT_SEARCHES = 8

function parseList(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed
          .filter((item): item is string => typeof item === "string")
          .slice(0, MAX_RECENT_SEARCHES)
      : []
  } catch {
    return []
  }
}

function writeList(items: string[]) {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items))
    window.dispatchEvent(new Event(RECENT_SEARCHES_EVENT))
  } catch {
    return
  }
}

export function readRecentSearches(): string[] {
  try {
    const canonical = parseList(window.localStorage.getItem(RECENT_SEARCHES_KEY))
    const legacyRaw = window.localStorage.getItem(LEGACY_RECENT_SEARCHES_KEY)
    if (legacyRaw === null) return canonical
    const legacy = parseList(legacyRaw)
    const merged: string[] = []
    for (const item of [...canonical, ...legacy]) {
      const clean = item.trim()
      if (!clean) continue
      if (merged.some((existing) => existing.toLowerCase() === clean.toLowerCase())) continue
      merged.push(clean)
    }
    const next = merged.slice(0, MAX_RECENT_SEARCHES)
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next))
    window.localStorage.removeItem(LEGACY_RECENT_SEARCHES_KEY)
    return next
  } catch {
    return []
  }
}

export function rememberSearch(query: string): void {
  const clean = query.trim()
  if (!clean) return
  const current = readRecentSearches().filter((item) => item.toLowerCase() !== clean.toLowerCase())
  writeList([clean, ...current].slice(0, MAX_RECENT_SEARCHES))
}

export function clearRecentSearches(): void {
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY)
    window.localStorage.removeItem(LEGACY_RECENT_SEARCHES_KEY)
    window.dispatchEvent(new Event(RECENT_SEARCHES_EVENT))
  } catch {
    return
  }
}

export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches())

  useEffect(() => {
    const refresh = () => setRecentSearches(readRecentSearches())
    const onStorage = (event: StorageEvent) => {
      if (
        event.key !== null &&
        event.key !== RECENT_SEARCHES_KEY &&
        event.key !== LEGACY_RECENT_SEARCHES_KEY
      ) {
        return
      }
      refresh()
    }
    window.addEventListener(RECENT_SEARCHES_EVENT, refresh)
    window.addEventListener("storage", onStorage)
    return () => {
      window.removeEventListener(RECENT_SEARCHES_EVENT, refresh)
      window.removeEventListener("storage", onStorage)
    }
  }, [])

  const addRecentSearch = useCallback((term: string) => {
    rememberSearch(term)
  }, [])

  const clear = useCallback(() => {
    clearRecentSearches()
  }, [])

  return { recentSearches, addRecentSearch, clearRecentSearches: clear }
}
