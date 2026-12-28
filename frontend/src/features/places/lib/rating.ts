import { formatRating as formatRatingValue } from "@/lib/format"
import type { Place } from "../types/place"

const MIN_RATINGS_FOR_SCORE = 3

const TIER_SCORES: Record<string, number> = {
  must_try: 5,
  good: 4,
  ok: 3,
  not_for_me: 1,
}

export interface RatingDisplay {
  score: number | null
  count: number
  trusted: boolean
}

export function ratingDisplay(
  place: Pick<Place, "ratingAvg" | "ratingCount" | "reviewCount" | "tierSummary" | "positiveRatio">,
): RatingDisplay {
  const count = place.ratingCount ?? place.tierSummary?.totalReviews ?? place.reviewCount ?? 0
  let score: number | null
  if (place.ratingAvg != null) {
    score = place.ratingAvg
  } else if (place.tierSummary) {
    score = weightedTierScore(place.tierSummary)
  } else {
    score = null
  }
  return { score, count, trusted: count >= MIN_RATINGS_FOR_SCORE }
}

export function weightedTierScore(summary: {
  mustTryCount: number
  goodCount: number
  okCount: number
  notForMeCount?: number
}): number | null {
  const total =
    summary.mustTryCount + summary.goodCount + summary.okCount + (summary.notForMeCount ?? 0)
  if (total === 0) return null
  const sum =
    TIER_SCORES.must_try * summary.mustTryCount +
    TIER_SCORES.good * summary.goodCount +
    TIER_SCORES.ok * summary.okCount +
    TIER_SCORES.not_for_me * (summary.notForMeCount ?? 0)
  return Math.round((sum / total) * 10) / 10
}

export function formatRating(display: RatingDisplay): string | null {
  if (!display.trusted || display.score === null) return null
  return formatRatingValue(display.score) + " ★"
}

export function ratingLine(place: Parameters<typeof ratingDisplay>[0]): string {
  const display = ratingDisplay(place)
  if (display.count === 0) return "Chưa có đánh giá"
  if (!display.trusted) return "Chưa đủ đánh giá · " + display.count + " đánh giá"
  const score = display.score === null ? "-" : formatRatingValue(display.score)
  return score + " ★ · " + display.count + " đánh giá"
}
