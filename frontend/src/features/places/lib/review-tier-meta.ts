import { AlertTriangleIcon, CheckIcon, FlameIcon, ThumbsUpIcon } from "lucide-react"
import type { ReviewTier } from "@rendez/schema"

export const REVIEW_TIER_META: Record<
  ReviewTier,
  {
    label: string
    hint: string
    icon: typeof FlameIcon
    badgeClass: string
  }
> = {
  must_try: {
    label: "Phải thử",
    hint: "Xuất sắc, rất đáng đi",
    icon: FlameIcon,
    badgeClass: "border-star/45 bg-star/15 text-foreground",
  },
  good: {
    label: "Rất ngon",
    hint: "Hài lòng, sẽ quay lại",
    icon: ThumbsUpIcon,
    badgeClass: "border-open/40 bg-open/15 text-open",
  },
  ok: {
    label: "Bình thường",
    hint: "Trải nghiệm trung lập, không có gì đặc biệt",
    icon: CheckIcon,
    badgeClass: "border-border bg-secondary text-secondary-foreground",
  },
  not_for_me: {
    label: "Cần cải thiện",
    hint: "Chưa ổn, cần cải thiện thêm",
    icon: AlertTriangleIcon,
    badgeClass: "border-destructive/40 bg-destructive/10 text-destructive",
  },
}

export function formatPlaceTrustLabel(
  mustTryCount: number | undefined,
  reviewCount: number,
): string | null {
  if (reviewCount <= 0) return null
  if (reviewCount < 5) return `${reviewCount} đánh giá`
  return `${mustTryCount ?? 0}/${reviewCount} Phải thử`
}
