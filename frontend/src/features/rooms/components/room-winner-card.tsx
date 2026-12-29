import { CrownIcon, NavigationIcon, RotateCcwIcon } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CATEGORY_META } from "@/features/places/lib/category-meta"
import type { Place } from "@/features/places/types/place"

interface RoomWinnerCardProps {
  readonly winnerPlace: Place
  readonly isMember: boolean
  readonly pending: boolean
  readonly onReopen: () => void
}

export function RoomWinnerCard({ winnerPlace, isMember, pending, onReopen }: RoomWinnerCardProps) {
  return (
    <Card className="border-primary/40 bg-primary/5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <CrownIcon className="size-4 shrink-0" aria-hidden="true" />
          <span>Địa điểm đã chốt cho nhóm</span>
        </div>
        {isMember ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={pending}
            onClick={onReopen}
            className="gap-1"
          >
            <RotateCcwIcon className="size-3" aria-hidden="true" />
            Mở lại
          </Button>
        ) : null}
      </div>
      <Link
        to={`/discover/${winnerPlace.id}`}
        className="mt-1.5 block font-display text-lg font-bold text-foreground hover:text-primary"
      >
        {winnerPlace.name}
      </Link>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {CATEGORY_META[winnerPlace.category]?.label ?? winnerPlace.category}
        {winnerPlace.district ? ` · ${winnerPlace.district}` : ""}
        {winnerPlace.address ? ` · ${winnerPlace.address}` : ""}
      </p>
      {winnerPlace.lat !== undefined && winnerPlace.lng !== undefined ? (
        <Button
          size="sm"
          variant="outline"
          className="mt-3 gap-1.5"
          nativeButton={false}
          render={
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${winnerPlace.lat},${winnerPlace.lng}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`Chỉ đường Google Maps tới ${winnerPlace.name}`}
            >
              <NavigationIcon className="size-3.5" aria-hidden="true" />
              Chỉ đường Google Maps
            </a>
          }
        />
      ) : null}
    </Card>
  )
}
