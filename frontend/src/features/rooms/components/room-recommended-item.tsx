import { CheckCircle2Icon, HeartIcon } from "lucide-react"
import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CATEGORY_META } from "@/features/places/lib/category-meta"
import { formatDistance } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { RoomRecommendedItem } from "../hooks/use-room-recommendations"

function formatSatisfactionPercent(score: number): number {
  return Math.round(Math.max(0, Math.min(1, score)) * 100)
}

interface RoomRecommendedItemCardProps {
  readonly item: RoomRecommendedItem
  readonly index: number
  readonly isSelected: boolean
  readonly isWinner: boolean
  readonly isMember: boolean
  readonly pending: boolean
  readonly onSelectPlace: (placeId: string) => void
  readonly onVote: (placeId: string) => void
  readonly onPickWinner: (placeId: string, placeName: string) => void
}

export function RoomRecommendedItemCard({
  item,
  index,
  isSelected,
  isWinner,
  isMember,
  pending,
  onSelectPlace,
  onVote,
  onPickWinner,
}: RoomRecommendedItemCardProps) {
  return (
    <li>
      <Card
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={`Chọn ${item.place.name}`}
        onClick={() => onSelectPlace(item.place.id)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            onSelectPlace(item.place.id)
          }
        }}
        className={cn(
          "cursor-pointer gap-2 p-3 transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          isSelected && "border-primary bg-primary/5",
          isWinner && "ring-2 ring-primary/40",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/15 px-1.5 text-xs font-bold text-primary">
                #{index + 1}
              </span>
              <Link
                to={`/discover/${item.place.id}`}
                onClick={(e) => e.stopPropagation()}
                className="truncate font-display text-sm font-bold text-foreground hover:text-primary"
              >
                {item.place.name}
              </Link>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {CATEGORY_META[item.place.category]?.label ?? item.place.category}
              {item.place.district ? ` · ${item.place.district}` : ""}
              {item.maxDistanceKm !== null
                ? ` · Xa nhất ${formatDistance(item.maxDistanceKm)}`
                : ""}
            </p>
            <p
              className="mt-1 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
              aria-label={`Điểm phù hợp nhóm ${formatSatisfactionPercent(item.groupScore)}%`}
            >
              Phù hợp nhóm {formatSatisfactionPercent(item.groupScore)}%
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant={item.votedByMe ? "default" : "outline"}
              disabled={!isMember || pending}
              onClick={(e) => {
                e.stopPropagation()
                onVote(item.place.id)
              }}
              className="gap-1 tabular-nums"
              aria-label={`Muốn đi ${item.place.name}`}
            >
              <HeartIcon
                className={cn("size-3.5", item.votedByMe && "fill-current")}
                aria-hidden="true"
              />
              {item.voteCount}
            </Button>

            {isMember && !isWinner ? (
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={pending}
                onClick={(e) => {
                  e.stopPropagation()
                  onPickWinner(item.place.id, item.place.name)
                }}
                className="gap-1"
              >
                <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                Chốt
              </Button>
            ) : null}
          </div>
        </div>

        {item.reasons.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {item.reasons.map((reason) => (
              <Badge key={reason} variant="secondary" className="h-5 px-2 text-xs font-normal">
                {reason}
              </Badge>
            ))}
          </div>
        ) : null}

        {item.satisfactionByMember.length > 0 ? (
          <div
            className="flex flex-wrap gap-1"
            aria-label={`Mức độ hài lòng của các thành viên cho ${item.place.name}`}
          >
            {item.satisfactionByMember.map((member) => {
              const percent = formatSatisfactionPercent(member.score)
              return (
                <span
                  key={member.memberId}
                  title={
                    member.matchesCriteria
                      ? "Hợp tiêu chí của thành viên"
                      : "Chưa hợp tiêu chí của thành viên"
                  }
                  aria-label={`${member.displayName}: ${percent}%${member.matchesCriteria ? ", hợp tiêu chí" : ", chưa hợp tiêu chí"}`}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs tabular-nums",
                    member.matchesCriteria
                      ? "border-border bg-background text-foreground"
                      : "border-destructive/40 bg-destructive/5 text-destructive",
                    percent < 50 && member.matchesCriteria && "text-muted-foreground",
                  )}
                >
                  <span className="max-w-24 truncate font-medium">{member.displayName}</span>
                  <span>{percent}%</span>
                </span>
              )
            })}
          </div>
        ) : null}
      </Card>
    </li>
  )
}
