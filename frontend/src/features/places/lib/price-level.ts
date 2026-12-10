import type { Place } from "../types/place"

const PRICE_LEVEL_LABELS: Record<1 | 2 | 3, string> = {
  1: "< 100k",
  2: "100–200k",
  3: "> 200k",
}

const PRICE_MAX_LABELS: Record<1 | 2 | 3, string> = {
  1: "Dưới 100k",
  2: "Từ 200k trở xuống",
  3: "Mọi tầm giá (gồm > 200k)",
}

export function priceLevelLabel(priceLevel: Place["priceLevel"]): string {
  if (priceLevel == null) return "Chưa có giá"
  return PRICE_LEVEL_LABELS[priceLevel]
}

export function priceMaxLabel(priceLevel: 1 | 2 | 3): string {
  return PRICE_MAX_LABELS[priceLevel]
}

export function priceLevelAriaLabel(priceLevel: Place["priceLevel"]): string {
  if (priceLevel == null) return "Chưa có thông tin mức giá"
  return `Tầm giá ${PRICE_LEVEL_LABELS[priceLevel]}`
}
