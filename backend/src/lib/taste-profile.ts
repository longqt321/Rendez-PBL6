import { createHash } from "node:crypto"
import {
  ONBOARDING_AMENITIES,
  ONBOARDING_COMPANIONS,
  ONBOARDING_NEEDS,
  ONBOARDING_TIME_SLOTS,
  TASTE_VIBES,
  isOpenNow,
  tasteProfileSchema,
  type OnboardingAmenity,
  type OnboardingCompanion,
  type OnboardingNeed,
  type OnboardingTimeSlot,
  type TastePriceLevel,
  type TasteProfile,
  type TasteVibe,
} from "@rendez/schema"
import type { Prisma } from "../../generated/prisma/client"
import { prisma } from "./prisma"

export function defaultTasteProfile(): TasteProfile {
  return {
    vibes: [],
    priceLevel: null,
    districts: [],
    needs: [],
    timeSlots: [],
    amenities: [],
    companions: [],
    updatedAt: null,
  }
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
  needs?: readonly OnboardingNeed[]
  timeSlots?: readonly OnboardingTimeSlot[]
  amenities?: readonly OnboardingAmenity[]
  companions?: readonly OnboardingCompanion[]
  updatedAt?: string | null
}): TasteProfile {
  const vibes = [...new Set(input.vibes ?? [])].filter((vibe) => TASTE_VIBES.includes(vibe))
  const districts = [...new Set(input.districts ?? [])].filter(
    (district) => typeof district === "string" && district.trim().length > 0,
  )
  const needs = [...new Set(input.needs ?? [])].filter((need) => ONBOARDING_NEEDS.includes(need))
  const timeSlots = [...new Set(input.timeSlots ?? [])].filter((slot) =>
    ONBOARDING_TIME_SLOTS.includes(slot),
  )
  const amenities = [...new Set(input.amenities ?? [])].filter((amenity) =>
    ONBOARDING_AMENITIES.includes(amenity),
  )
  const companions = [...new Set(input.companions ?? [])].filter((companion) =>
    ONBOARDING_COMPANIONS.includes(companion),
  )
  return {
    vibes,
    priceLevel:
      input.priceLevel === 1 || input.priceLevel === 2 || input.priceLevel === 3
        ? input.priceLevel
        : null,
    districts,
    needs,
    timeSlots,
    amenities,
    companions,
    updatedAt: input.updatedAt ?? null,
  }
}

export function tasteToJson(taste: TasteProfile): Prisma.InputJsonValue {
  return {
    vibes: taste.vibes,
    priceLevel: taste.priceLevel,
    districts: taste.districts,
    needs: taste.needs,
    timeSlots: taste.timeSlots,
    amenities: taste.amenities,
    companions: taste.companions,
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
  return (
    taste.vibes.length === 0 &&
    taste.priceLevel === null &&
    taste.districts.length === 0 &&
    taste.needs.length === 0 &&
    taste.timeSlots.length === 0 &&
    taste.amenities.length === 0 &&
    taste.companions.length === 0
  )
}

export interface OnboardingPlaceSignal {
  category: string
  name: string
  tags?: readonly string[]
  description?: string | null
  opening_hours?: string | null
}

export const MAX_ONBOARDING_BOOST = 0.2
export const ONBOARDING_DECAY_HALF_LIFE_DAYS = 30
export const THOMPSON_EXPLORATION_MAX_EVENTS = 20
export const THOMPSON_EXPLORATION_MAX_DAYS = 14

const ONBOARDING_BOOST_WEIGHTS = {
  need: 0.06,
  companion: 0.04,
  timeSlot: 0.05,
  amenity: 0.05,
} as const

const TIME_SLOT_HOURS: Record<OnboardingTimeSlot, number> = {
  morning: 8,
  noon: 12,
  afternoon: 15,
  evening: 19,
  late_night: 23,
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/đ/gu, "d")
    .replace(/Đ/gu, "D")
    .toLowerCase()
}

function normalizeCategory(category: string): string {
  return category.replaceAll("_", "-")
}

interface PlaceRule {
  categories: readonly string[]
  keywords: readonly string[]
}

const NEED_RULES: Record<OnboardingNeed, PlaceRule> = {
  work_study: {
    categories: ["cafe", "bakery"],
    keywords: ["wifi", "yen tinh", "quiet", "lam viec", "study", "work", "dieu hoa", "may lanh"],
  },
  date: {
    categories: ["cafe", "dessert", "bar", "restaurant"],
    keywords: ["view", "lang man", "romantic", "dep", "rooftop", "date", "cocktail", "canh"],
  },
  friends: {
    categories: ["bar", "restaurant", "street-food", "entertainment"],
    keywords: ["nhom", "group", "chill", "karaoke", "game", "ban be"],
  },
  family: {
    categories: ["restaurant", "bakery", "dessert"],
    keywords: ["gia dinh", "family", "tre em", "kid", "rong rai"],
  },
  solo_relax: {
    categories: ["cafe", "bakery"],
    keywords: ["yen tinh", "quiet", "sach", "book", "view", "thien nhien"],
  },
  late_night: {
    categories: ["bar", "street-food", "entertainment"],
    keywords: ["khuya", "late night", "late-night", "24/7", "mo khuya", "dem"],
  },
}

const COMPANION_RULES: Record<OnboardingCompanion, PlaceRule> = {
  solo: {
    categories: ["cafe", "bakery"],
    keywords: ["yen tinh", "quiet", "sach", "book", "mot minh"],
  },
  close_friends: {
    categories: ["cafe", "bar", "street-food"],
    keywords: ["ban be", "nhom nho", "chill"],
  },
  group: {
    categories: ["restaurant", "entertainment", "bar"],
    keywords: ["nhom", "group", "rong rai", "ban dai", "karaoke"],
  },
  partner: {
    categories: ["cafe", "dessert", "bar", "restaurant"],
    keywords: ["view", "lang man", "rooftop", "dep", "hen ho", "date"],
  },
  family: {
    categories: ["restaurant", "bakery", "dessert"],
    keywords: ["gia dinh", "family", "tre em", "kid"],
  },
  colleagues: {
    categories: ["cafe", "restaurant"],
    keywords: ["wifi", "dieu hoa", "may lanh", "yen tinh", "lam viec", "colleague"],
  },
}

const AMENITY_KEYWORDS: Record<OnboardingAmenity, readonly string[]> = {
  quiet: ["yen tinh", "quiet", "peaceful", "yen lang", "sach"],
  view: ["view", "rooftop", "canh", "ngam", "song", "bien", "landmark"],
  parking: ["parking", "do xe", "gui xe", "bai xe", "cho dau xe"],
  aircon: ["aircon", "may lanh", "dieu hoa", "dieu hoa nhiet do"],
  wifi: ["wifi", "wi-fi", "internet"],
  late_open: ["khuya", "late night", "late-night", "24/7", "mo khuya", "dem"],
}

function vietnamDateAtHour(hour: number, now: Date): Date {
  const vnNow = new Date(now.getTime() + 7 * 3_600_000)
  return new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate(), hour - 7, 0, 0, 0),
  )
}

export function isPlaceOpenInTimeSlot(
  openingHours: string | null | undefined,
  slot: OnboardingTimeSlot,
  now: Date = new Date(),
): boolean {
  if (!openingHours) return false
  return isOpenNow(openingHours, vietnamDateAtHour(TIME_SLOT_HOURS[slot], now)) === true
}

function placeMatchesRule(
  place: OnboardingPlaceSignal,
  haystack: string,
  rule: PlaceRule,
): boolean {
  if (rule.categories.includes(normalizeCategory(place.category))) return true
  return rule.keywords.some((keyword) => haystack.includes(keyword))
}

function average(values: readonly number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function onboardingPlaceBoost(
  taste: TasteProfile,
  place: OnboardingPlaceSignal,
  now: Date = new Date(),
): number {
  const haystack = normalizeText(
    [place.name, ...(place.tags ?? []), place.description ?? ""].join(" "),
  )
  const needScore = average(
    taste.needs.map((need) => (placeMatchesRule(place, haystack, NEED_RULES[need]) ? 1 : 0)),
  )
  const companionScore = average(
    taste.companions.map((companion) =>
      placeMatchesRule(place, haystack, COMPANION_RULES[companion]) ? 1 : 0,
    ),
  )
  const timeSlotScore = average(
    taste.timeSlots.map((slot) => (isPlaceOpenInTimeSlot(place.opening_hours, slot, now) ? 1 : 0)),
  )
  const amenityScore = average(
    taste.amenities.map((amenity) => {
      if (
        amenity === "late_open" &&
        isPlaceOpenInTimeSlot(place.opening_hours, "late_night", now)
      ) {
        return 1
      }
      return AMENITY_KEYWORDS[amenity].some((keyword) => haystack.includes(keyword)) ? 1 : 0
    }),
  )
  const boost =
    ONBOARDING_BOOST_WEIGHTS.need * needScore +
    ONBOARDING_BOOST_WEIGHTS.companion * companionScore +
    ONBOARDING_BOOST_WEIGHTS.timeSlot * timeSlotScore +
    ONBOARDING_BOOST_WEIGHTS.amenity * amenityScore
  return Math.min(MAX_ONBOARDING_BOOST, Math.max(0, boost))
}

export function onboardingDecayFactor(taste: TasteProfile, now: Date = new Date()): number {
  if (!taste.updatedAt) return 1
  const updatedAtMs = Date.parse(taste.updatedAt)
  if (!Number.isFinite(updatedAtMs)) return 1
  const ageDays = Math.max(0, (now.getTime() - updatedAtMs) / 86_400_000)
  return Math.pow(0.5, ageDays / ONBOARDING_DECAY_HALF_LIFE_DAYS)
}

export function createSeededRng(seed: string): () => number {
  const digest = createHash("sha256").update(seed).digest()
  let state = digest.readUInt32LE(0) || 1
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function sampleGamma(shape: number, rng: () => number): number {
  if (shape < 1) {
    return sampleGamma(shape + 1, rng) * Math.pow(Math.max(rng(), Number.EPSILON), 1 / shape)
  }
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  for (;;) {
    let x: number
    let v: number
    do {
      const u1 = Math.max(rng(), Number.EPSILON)
      const u2 = rng()
      x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
      v = 1 + c * x
    } while (v <= 0)
    v = v * v * v
    const u = rng()
    if (u < 1 - 0.0331 * x * x * x * x) return d * v
    if (Math.log(Math.max(u, Number.EPSILON)) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
      return d * v
    }
  }
}

export function sampleBeta(alpha: number, beta: number, rng: () => number): number {
  const safeAlpha = Math.max(Number.EPSILON, alpha)
  const safeBeta = Math.max(Number.EPSILON, beta)
  const x = sampleGamma(safeAlpha, rng)
  const y = sampleGamma(safeBeta, rng)
  const sum = x + y
  return sum > 0 ? x / sum : 0.5
}

export interface CategoryBehaviorStats {
  positive: number
  negative: number
}

export function thompsonCategoryAlpha(
  taste: TasteProfile,
  category: string,
  stats?: CategoryBehaviorStats,
): number {
  const normalized = normalizeCategory(category)
  const onboardingAffinity = taste.vibes.includes(normalized as TasteVibe) ? 1 : 0
  return 1 + onboardingAffinity + (stats?.positive ?? 0)
}

export function thompsonCategoryBeta(stats?: CategoryBehaviorStats): number {
  return 1 + (stats?.negative ?? 0)
}

export function sampleCategoryThompson(
  taste: TasteProfile,
  category: string,
  stats: CategoryBehaviorStats | undefined,
  rng: () => number,
): number {
  const alpha = thompsonCategoryAlpha(taste, category, stats)
  const beta = thompsonCategoryBeta(stats)
  return sampleBeta(alpha, beta, rng)
}

export function isThompsonExplorationActive(
  taste: TasteProfile,
  eventCount: number,
  now: Date = new Date(),
): boolean {
  if (eventCount >= THOMPSON_EXPLORATION_MAX_EVENTS) return false
  if (!taste.updatedAt) return true
  const updatedAtMs = Date.parse(taste.updatedAt)
  if (!Number.isFinite(updatedAtMs)) return true
  const ageDays = Math.max(0, (now.getTime() - updatedAtMs) / 86_400_000)
  return ageDays <= THOMPSON_EXPLORATION_MAX_DAYS
}
