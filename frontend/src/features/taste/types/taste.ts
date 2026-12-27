export type TasteVibe =
  "cafe" | "restaurant" | "street-food" | "bakery" | "bar" | "dessert" | "entertainment"

export interface TasteProfile {
  vibes: TasteVibe[]
  priceLevel: 1 | 2 | 3 | null
  districts: string[]
  updatedAt: string | null
}

export interface UpdateTasteInput {
  vibes: TasteVibe[]
  priceLevel: 1 | 2 | 3 | null
  districts: string[]
}

export interface TasteResponse {
  taste: TasteProfile
}

export const TASTE_VIBES: readonly TasteVibe[] = [
  "cafe",
  "restaurant",
  "street-food",
  "bakery",
  "bar",
  "dessert",
  "entertainment",
]

export const TASTE_VIBE_OPTIONS: readonly { id: TasteVibe; label: string }[] = [
  { id: "cafe", label: "Cà phê & Làm việc" },
  { id: "restaurant", label: "Đặc sản & Hải sản" },
  { id: "street-food", label: "Ăn vặt đường phố" },
  { id: "bakery", label: "Tiệm bánh" },
  { id: "bar", label: "Bar & Chill tối" },
  { id: "dessert", label: "Trà sữa & Tráng miệng" },
  { id: "entertainment", label: "Giải trí & Vui chơi" },
]

export const TASTE_PRICE_OPTIONS: readonly { id: 1 | 2 | 3; label: string }[] = [
  { id: 1, label: "Bình dân (<100k)" },
  { id: 2, label: "Vừa phải (100–200k)" },
  { id: 3, label: "Cao cấp (>200k)" },
]

export const EMPTY_TASTE: TasteProfile = {
  vibes: [],
  priceLevel: null,
  districts: [],
  updatedAt: null,
}

export const MAX_TASTE_DISTRICTS = 6

export function isTasteVibe(value: unknown): value is TasteVibe {
  return typeof value === "string" && (TASTE_VIBES as readonly string[]).includes(value)
}

export function normalizeTaste(input: Partial<TasteProfile> | null | undefined): TasteProfile {
  if (!input) return { ...EMPTY_TASTE, vibes: [], districts: [] }
  const vibes = Array.isArray(input.vibes)
    ? [...new Set(input.vibes.filter(isTasteVibe))].slice(0, 10)
    : []
  const priceLevel =
    input.priceLevel === 1 || input.priceLevel === 2 || input.priceLevel === 3
      ? input.priceLevel
      : null
  const districts = Array.isArray(input.districts)
    ? [
        ...new Set(input.districts.filter((item): item is string => typeof item === "string")),
      ].slice(0, MAX_TASTE_DISTRICTS)
    : []
  return {
    vibes,
    priceLevel,
    districts,
    updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : null,
  }
}

export function hasTasteSelection(taste: TasteProfile | null | undefined): boolean {
  if (!taste) return false
  return taste.vibes.length > 0 || taste.priceLevel !== null || taste.districts.length > 0
}
