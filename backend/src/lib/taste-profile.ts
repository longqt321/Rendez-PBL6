import {
  TASTE_VIBES,
  tasteProfileSchema,
  type TastePriceLevel,
  type TasteProfile,
  type TasteVibe,
} from "@rendez/schema"
import type { Prisma } from "../../generated/prisma/client"
import { prisma } from "./prisma"

export function defaultTasteProfile(): TasteProfile {
  return { vibes: [], priceLevel: null, districts: [], updatedAt: null }
}

export function normalizeTasteProfile(raw: unknown): TasteProfile {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return defaultTasteProfile()
  const parsed = tasteProfileSchema.safeParse(raw)
  if (!parsed.success) return defaultTasteProfile()
  return parsed.data
}

export function buildTastePrefsRecord(input: {
  vibes?: readonly TasteVibe[]
  priceLevel?: TastePriceLevel | null
  districts?: readonly string[]
  updatedAt?: string | null
}): TasteProfile {
  const vibes = [...new Set(input.vibes ?? [])].filter((vibe) => TASTE_VIBES.includes(vibe))
  const districts = [...new Set(input.districts ?? [])].filter(
    (district) => typeof district === "string" && district.trim().length > 0,
  )
  return {
    vibes,
    priceLevel:
      input.priceLevel === 1 || input.priceLevel === 2 || input.priceLevel === 3
        ? input.priceLevel
        : null,
    districts,
    updatedAt: input.updatedAt ?? null,
  }
}

export function tasteToJson(taste: TasteProfile): Prisma.InputJsonValue {
  return {
    vibes: taste.vibes,
    priceLevel: taste.priceLevel,
    districts: taste.districts,
    updatedAt: taste.updatedAt,
  }
}

export async function getUserTaste(userId: string): Promise<TasteProfile> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { tastePrefs: true },
  })
  return normalizeTasteProfile(user?.tastePrefs)
}

export function isTasteEmpty(taste: TasteProfile): boolean {
  return taste.vibes.length === 0 && taste.priceLevel === null && taste.districts.length === 0
}
