import { BookmarkIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SaveToCollectionDialog } from "@/features/collections/components/save-to-collection-dialog"
import { cn } from "@/lib/utils"
import type { Place } from "../types/place"

interface PlaceCardBadgesProps {
  readonly place: Place
  readonly isNew: boolean
  readonly openState: boolean | null
  readonly rankBadge?: string
  readonly isSaved?: boolean
  readonly actionSlot?: React.ReactNode
}

export function PlaceCardBadges({
  place,
  isNew,
  openState,
  rankBadge,
  isSaved,
  actionSlot,
}: PlaceCardBadgesProps) {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-scrim/55 to-transparent"
      />

      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        {rankBadge ? (
          <span className="grid h-7 min-w-7 place-items-center rounded-control bg-primary px-2 font-display text-sm font-bold text-primary-foreground shadow-sm">
            {rankBadge}
          </span>
        ) : openState === true ? (
          <Badge className="h-6 gap-1.5 border-transparent bg-open px-2 text-xs font-medium text-open-foreground shadow-xs">
            <span className="size-1.5 rounded-full bg-open-foreground" aria-hidden="true" />
            Đang mở
          </Badge>
        ) : openState === false ? (
          <Badge
            variant="outline"
            className="h-6 border-border/70 bg-background/85 px-2 text-xs font-medium text-muted-foreground backdrop-blur-sm"
          >
            Đã đóng
          </Badge>
        ) : null}
        {isNew ? (
          <Badge className="h-6 border-transparent bg-primary px-2 text-xs text-primary-foreground">
            Mới
          </Badge>
        ) : null}
      </div>

      <div className="absolute top-2.5 right-2.5 z-10">
        {actionSlot ?? (
          <SaveToCollectionDialog placeId={place.id} placeName={place.name}>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={
                isSaved
                  ? `Đã lưu ${place.name}, quản lý bộ sưu tập`
                  : `Lưu ${place.name} vào bộ sưu tập`
              }
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
              }}
              className={cn(
                "size-9 shadow-xs backdrop-blur-sm transition-colors",
                isSaved
                  ? "border-primary/40 bg-primary/15 text-primary hover:bg-primary/25"
                  : "border-border bg-background/95 text-foreground/85 hover:bg-background hover:text-foreground",
              )}
            >
              <BookmarkIcon
                className={cn("size-4", isSaved && "fill-current")}
                aria-hidden="true"
              />
            </Button>
          </SaveToCollectionDialog>
        )}
      </div>
    </>
  )
}

export function PlaceCardTags({ tags }: Readonly<{ tags: string[] }>) {
  const visibleTags = tags.slice(0, 3)
  const hiddenTagCount = tags.length - visibleTags.length
  if (visibleTags.length === 0) return null

  return (
    <ul className="flex flex-wrap gap-1" aria-label="Thẻ gợi ý">
      {visibleTags.map((tag) => (
        <li key={tag}>
          <Badge variant="outline" className="h-5 px-1.5 text-xs font-normal text-muted-foreground">
            #{tag}
          </Badge>
        </li>
      ))}
      {hiddenTagCount > 0 ? (
        <li
          aria-label={`${hiddenTagCount} thẻ khác`}
          className="flex h-5 items-center px-1 text-xs text-muted-foreground"
        >
          +{hiddenTagCount}
        </li>
      ) : null}
    </ul>
  )
}
