import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CrownIcon,
  ExternalLinkIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  Trash2Icon,
} from "lucide-react"
import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CATEGORY_META } from "@/features/places/lib/category-meta"
import { formatDistance } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ScoredCandidate } from "../lib/room-scoring"
import type { Room } from "../types/room"

interface RoomCandidateCardProps {
  readonly rank: number
  readonly item: ScoredCandidate
  readonly proposerName?: string
  readonly roomPhase: Room["phase"]
  readonly isMember: boolean
  readonly isOwner: boolean
  readonly canRemove: boolean
  readonly isSelected: boolean
  readonly isWinner: boolean
  readonly pending: boolean
  readonly vote?: Room["voteSummaries"][number]
  readonly onSelectPlace: (placeId: string) => void
  readonly onRemove: (candidateId: string, placeName: string) => void
  readonly onSwipeVote: (candidateId: string, decision: "like" | "pass") => void
  readonly onFinalize: (winnerPlaceId: string) => void
}

export function RoomCandidateCard({
  rank,
  item,
  proposerName,
  roomPhase,
  isMember,
  isOwner,
  canRemove,
  isSelected,
  isWinner,
  pending,
  vote,
  onSelectPlace,
  onRemove,
  onSwipeVote,
  onFinalize,
}: RoomCandidateCardProps) {
  const place = item.candidate.place

  return (
    <Card
      onClick={() => onSelectPlace(place.id)}
      className={cn(
        "cursor-pointer gap-2.5 p-3.5 transition-colors hover:border-primary/50",
        isSelected && "border-primary bg-primary/5 ring-1 ring-primary/30",
        isWinner && "border-primary ring-2 ring-primary/40",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={item.conflicts.length === 0 ? "default" : "secondary"}
              className="font-mono text-xs"
            >
              #{rank}
            </Badge>
            {isWinner ? (
              <Badge variant="default" className="gap-1 text-xs">
                <CrownIcon className="size-3" aria-hidden="true" />
                Đã chốt
              </Badge>
            ) : null}
            <h3 className="truncate font-display text-base font-bold">{place.name}</h3>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {CATEGORY_META[place.category].label} · {place.address}
            {proposerName ? ` · Đề xuất bởi ${proposerName}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon-xs"
            nativeButton={false}
            render={<Link to={`/discover/${place.id}`} />}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Xem chi tiết ${place.name}`}
          >
            <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
          </Button>
          {canRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={pending}
              onClick={(e) => {
                e.stopPropagation()
                onRemove(item.candidate.id, place.name)
              }}
              aria-label={`Gỡ đề xuất ${place.name}`}
            >
              <Trash2Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {/* Điểm đáp ứng tiêu chí & mâu thuẫn */}
      <div className="flex flex-wrap items-center gap-1.5">
        {item.totalCriteriaCount > 0 ? (
          item.conflicts.length === 0 ? (
            <Badge
              variant="outline"
              className="gap-1 border-primary/40 bg-primary/10 text-xs text-primary"
            >
              <CheckCircle2Icon className="size-3" aria-hidden="true" />
              Đáp ứng {item.satisfiedCount}/{item.totalCriteriaCount} tiêu chí
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1 border-destructive/40 bg-destructive/10 text-xs text-destructive"
            >
              <AlertTriangleIcon className="size-3" aria-hidden="true" />
              Đáp ứng {item.satisfiedCount}/{item.totalCriteriaCount} · {item.conflicts.length} mâu
              thuẫn
            </Badge>
          )
        ) : (
          <Badge variant="outline" className="text-xs text-muted-foreground">
            Chưa có tiêu chí đối chiếu
          </Badge>
        )}

        {item.avgDistanceKm !== null ? (
          <Badge variant="secondary" className="text-xs">
            TB {formatDistance(item.avgDistanceKm)}
            {item.maxDistanceKm !== null ? ` · Xa nhất ${formatDistance(item.maxDistanceKm)}` : ""}
          </Badge>
        ) : null}
      </div>

      {/* Hành động bình chọn / chốt trực tiếp khi đang voting */}
      {roomPhase === "voting" && isMember ? (
        <div
          role="presentation"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant={vote?.myDecision === "like" ? "default" : "outline"}
              disabled={pending}
              onClick={() => onSwipeVote(item.candidate.id, "like")}
            >
              <ThumbsUpIcon className="size-3" aria-hidden="true" />
              Thích ({vote?.likeCount ?? 0})
            </Button>
            <Button
              type="button"
              size="xs"
              variant={vote?.myDecision === "pass" ? "destructive" : "outline"}
              disabled={pending}
              onClick={() => onSwipeVote(item.candidate.id, "pass")}
            >
              <ThumbsDownIcon className="size-3" aria-hidden="true" />
              Bỏ qua ({vote?.passCount ?? 0})
            </Button>
          </div>
          {isOwner ? (
            <Button
              type="button"
              size="xs"
              variant="secondary"
              disabled={pending}
              onClick={() => onFinalize(place.id)}
            >
              <CrownIcon className="size-3" aria-hidden="true" />
              Chốt quán này
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Chi tiết mâu thuẫn với từng người */}
      {item.conflicts.length > 0 ? (
        <ul className="space-y-0.5 rounded-control bg-destructive/5 px-2.5 py-2 text-xs text-destructive">
          {item.conflicts.map((conflict) => (
            <li key={`${conflict.memberId}-${conflict.proposalId}`}>
              <strong>{conflict.memberName}:</strong> {conflict.reason}
            </li>
          ))}
        </ul>
      ) : null}

      {/* Khoảng cách tới từng thành viên */}
      {item.distances.length > 0 ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {item.distances.map((d) => (
            <span key={d.memberId}>
              {d.displayName}:{" "}
              <strong className="text-foreground">{formatDistance(d.distanceKm)}</strong>
            </span>
          ))}
        </div>
      ) : null}
    </Card>
  )
}
