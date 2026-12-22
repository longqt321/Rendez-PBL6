import { normalizeTaste, type TasteProfile } from "../types/taste"

const TASTE_STORAGE_PREFIX = "rendez_taste_local:"

function storageKeyForUser(userId: string): string {
  return `${TASTE_STORAGE_PREFIX}${userId}`
}

export function readLocalTaste(userId: string): TasteProfile | null {
  try {
    if (typeof window === "undefined") return null
    const raw = window.localStorage.getItem(storageKeyForUser(userId))
    if (!raw) return null
    return normalizeTaste(JSON.parse(raw) as Partial<TasteProfile>)
  } catch {
    return null
  }
}

export function writeLocalTaste(userId: string, taste: TasteProfile): void {
  try {
    if (typeof window === "undefined") return
    window.localStorage.setItem(storageKeyForUser(userId), JSON.stringify(taste))
  } catch {
    return
  }
}

export function clearLocalTaste(userId: string): void {
  try {
    if (typeof window === "undefined") return
    window.localStorage.removeItem(storageKeyForUser(userId))
  } catch {
    return
  }
}
