import { Badge } from "@/components/ui/badge"
import type { RoomGroupInsight, RoomGroupStrategy } from "../hooks/use-room-recommendations"

const GROUP_STRATEGY_LABELS: Record<RoomGroupStrategy, string> = {
  aligned: "Cả nhóm đồng gu",
  balanced: "Cân bằng gu",
  conflict: "Gu khá lệch",
}

export function RoomGroupInsightCard({
  groupInsight,
}: Readonly<{ groupInsight: RoomGroupInsight }>) {
  return (
    <section
      aria-label={`Đồng thuận nhóm ${groupInsight.consensus}%`}
      className="rounded-control border border-border/70 bg-muted/20 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Đồng thuận nhóm {groupInsight.consensus}%
        </span>
        <Badge variant="secondary" className="h-5 px-2 text-xs font-medium">
          {GROUP_STRATEGY_LABELS[groupInsight.strategy]}
        </Badge>
      </div>
      <div
        role="progressbar"
        aria-label="Mức đồng thuận của nhóm"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={groupInsight.consensus}
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${Math.max(0, Math.min(100, groupInsight.consensus))}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{groupInsight.summary}</p>
    </section>
  )
}
