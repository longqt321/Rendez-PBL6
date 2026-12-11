import { isAfter, isValid, parseISO, subDays } from "date-fns"
import {
  BookmarkIcon,
  EyeOffIcon,
  MapPinIcon,
  NavigationIcon,
  SparklesIcon,
  ThumbsUpIcon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Progress } from "@/components/ui/progress"
import { CoverImage } from "@/components/shared/cover-image"
import { placeImageAlt } from "@/components/shared/place-image-alt"
import { SaveToCollectionDialog } from "@/features/collections/components/save-to-collection-dialog"
import { formatDistance } from "@/lib/format"
import { emitFeedbackHide, emitPlaceClick, emitPlaceImpression } from "@/lib/events"
import { cn } from "@/lib/utils"
import { isOpenNow } from "../lib/opening-hours"
import { categoryLabel } from "../lib/category-meta"
import { formatPlaceTrustLabel } from "../lib/review-tier-meta"
import { priceLevelAriaLabel, priceLevelLabel } from "../lib/price-level"
import type { Place } from "../types/place"

const NEW_PLACE_DAYS = 14

function isRecentlyPublished(publishedAt: string | null): boolean {
  if (publishedAt === null) return false
  const date = parseISO(publishedAt)
  if (!isValid(date)) return false
  return isAfter(date, subDays(new Date(), NEW_PLACE_DAYS))
}

interface PlaceCardProps {
  readonly place: Place
  readonly distanceKm?: number
  readonly variant?: "default" | "horizontal" | "featured"
  readonly rankBadge?: string
  readonly subtitleNote?: string
  readonly priority?: boolean
  readonly allowHide?: boolean
  readonly isSaved?: boolean
  /** Slot thay thế nút Bookmark ở góc phải trên (vd: nút X gỡ khỏi bộ sưu tập, tránh đè nút). */
  readonly actionSlot?: React.ReactNode
  readonly className?: string
}

interface PlaceCardBadgesProps {
  readonly place: Place
  readonly isNew: boolean
  readonly openState: boolean | null
  readonly rankBadge?: string
  readonly isSaved?: boolean
  readonly actionSlot?: React.ReactNode
}

function PlaceCardBadges({
  place,
  isNew,
  openState,
  rankBadge,
  isSaved,
  actionSlot,
}: PlaceCardBadgesProps) {
  return (
    <>
      {/* Lớp phủ tối cố định (--scrim) giúp tương phản ổn định trên cả Light & Dark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-scrim/55 to-transparent"
      />

      {/* Overlay 1 (góc trên trái): duy nhất 1 badge ưu tiên (Hạng > Đang mở > Mới) */}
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
        ) : isNew ? (
          <Badge className="h-6 border-transparent bg-primary px-2 text-xs text-primary-foreground">
            Mới
          </Badge>
        ) : null}
      </div>

      {/* Overlay 2 (góc trên phải): actionSlot hoặc nút Lưu quán (36px touch target) */}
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

function PlaceCardTags({ tags }: Readonly<{ tags: string[] }>) {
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

export function PlaceCard({
  place,
  distanceKm,
  variant = "default",
  rankBadge,
  subtitleNote,
  priority = false,
  allowHide = true,
  isSaved = false,
  actionSlot,
  className,
}: PlaceCardProps) {
  const openState = isOpenNow(place.openingHours ?? null)
  const isNew = isRecentlyPublished(place.publishedAt)
  const [hidden, setHidden] = useState(false)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const impressionSentRef = useRef(false)

  useEffect(() => {
    const el = cardRef.current
    if (!el || impressionSentRef.current || typeof IntersectionObserver === "undefined") return
    let timer: ReturnType<typeof setTimeout> | null = null
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry?.isIntersecting && !impressionSentRef.current) {
          timer = setTimeout(() => {
            if (!impressionSentRef.current) {
              impressionSentRef.current = true
              emitPlaceImpression(place.id)
              observer.disconnect()
            }
          }, 400)
        } else if (timer) {
          clearTimeout(timer)
          timer = null
        }
      },
      { threshold: 0.5 },
    )
    observer.observe(el)
    return () => {
      if (timer) clearTimeout(timer)
      observer.disconnect()
    }
  }, [place.id])

  if (hidden) return null

  if (variant === "horizontal") {
    return (
      <Card
        ref={cardRef}
        className={cn(
          "group relative flex-row items-stretch gap-0 overflow-hidden border-border/80 p-0 shadow-(--shadow-soft) transition-colors hover:border-foreground/20",
          className,
        )}
      >
        <CoverImage
          src={place.imageUrl}
          placeholder={place.category}
          name={place.name}
          alt={placeImageAlt(place)}
          priority={priority}
          sizes="(min-width: 768px) 220px, 140px"
          className="w-32 shrink-0 sm:w-40"
        >
          {rankBadge ? (
            <span className="absolute top-2 left-2 grid h-6 min-w-6 place-items-center rounded-control bg-primary px-1.5 font-display text-xs font-bold text-primary-foreground shadow-sm">
              {rankBadge}
            </span>
          ) : openState === true ? (
            <Badge className="absolute top-2 left-2 h-5 border-transparent bg-open px-1.5 text-xs font-medium text-open-foreground">
              Đang mở
            </Badge>
          ) : openState === false ? (
            <Badge
              variant="outline"
              className="absolute top-2 left-2 h-5 border-border/70 bg-background/85 px-1.5 text-xs font-medium text-muted-foreground backdrop-blur-sm"
            >
              Đã đóng
            </Badge>
          ) : null}
        </CoverImage>

        <CardContent className="flex min-w-0 flex-1 flex-col gap-1.5 p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate font-medium text-primary">
              {categoryLabel(place.category)}
              {place.district ? ` · ${place.district}` : ""}
            </span>
            <div className="relative z-10 flex shrink-0 items-center gap-1.5">
              {place.priceLevel ? (
                <span
                  aria-label={priceLevelAriaLabel(place.priceLevel)}
                  className="font-semibold text-foreground"
                >
                  {priceLevelLabel(place.priceLevel)}
                </span>
              ) : null}
              {actionSlot ?? (
                <SaveToCollectionDialog placeId={place.id} placeName={place.name}>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Lưu ${place.name} vào bộ sưu tập`}
                    onClick={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <BookmarkIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                </SaveToCollectionDialog>
              )}
            </div>
          </div>

          <h3 className="font-display text-base leading-snug font-bold tracking-tight">
            <Link
              to={`/discover/${place.id}`}
              viewTransition
              onClick={() => emitPlaceClick(place.id)}
              className="line-clamp-1 outline-none after:absolute after:inset-0 focus-visible:underline"
            >
              {place.name}
            </Link>
          </h3>

          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPinIcon className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{place.address}</span>
          </p>

          {subtitleNote ? (
            <p className="line-clamp-1 text-xs font-medium text-foreground/80">{subtitleNote}</p>
          ) : null}

          <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
            {place.reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                <ThumbsUpIcon className="size-3 text-primary" aria-hidden="true" />
                {place.positiveRatio}% tích cực ({place.reviewCount})
              </span>
            ) : (
              <span>{formatPlaceTrustLabel(place.mustTryCount, place.reviewCount)}</span>
            )}
            {distanceKm !== undefined ? (
              <span className="flex items-center gap-0.5 font-semibold text-primary">
                <NavigationIcon className="size-3" aria-hidden="true" />
                {formatDistance(distanceKm)}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card
      ref={cardRef}
      className="group relative gap-0 overflow-hidden border-border/80 p-0 shadow-(--shadow-soft) transition-colors hover:border-foreground/20"
    >
      <CoverImage
        src={place.imageUrl}
        placeholder={place.category}
        name={place.name}
        alt={placeImageAlt(place)}
        priority={priority}
        sizes={
          variant === "featured"
            ? "(min-width: 1024px) 60vw, 100vw"
            : "(min-width: 768px) 33vw, 50vw"
        }
        className={cn(
          "w-full shrink-0",
          variant === "featured" ? "aspect-[16/10]" : "aspect-[5/4]",
        )}
      >
        <PlaceCardBadges
          place={place}
          isNew={isNew}
          openState={openState}
          rankBadge={rankBadge}
          isSaved={isSaved}
          actionSlot={actionSlot}
        />
      </CoverImage>

      <CardContent className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate font-medium text-primary">
            {categoryLabel(place.category)}
            {place.district ? ` · ${place.district}` : ""}
          </span>
          <div className="relative z-10 flex items-center gap-1.5">
            <span
              aria-label={priceLevelAriaLabel(place.priceLevel)}
              className="shrink-0 font-semibold text-foreground"
            >
              {priceLevelLabel(place.priceLevel)}
            </span>
            {allowHide ? (
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                title="Ẩn gợi ý này"
                aria-label={`Ẩn gợi ý ${place.name}`}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  emitFeedbackHide(place.id)
                  setHidden(true)
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>

        <h3
          className={cn(
            "font-display leading-snug font-bold tracking-tight",
            variant === "featured" ? "text-xl" : "text-base",
          )}
        >
          <Link
            to={`/discover/${place.id}`}
            viewTransition
            onClick={() => emitPlaceClick(place.id)}
            className="line-clamp-1 outline-none after:absolute after:inset-0 focus-visible:underline"
          >
            {place.name}
          </Link>
        </h3>

        {subtitleNote ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-foreground/85">{subtitleNote}</p>
        ) : null}

        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <MapPinIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-1">{place.address}</span>
        </p>

        <PlaceCardTags tags={place.tags} />

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-2.5 text-xs text-muted-foreground tabular-nums">
          <div className="flex min-w-0 items-center gap-2">
            {place.reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1 truncate font-semibold text-foreground">
                <ThumbsUpIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                {place.positiveRatio}% tích cực · {place.reviewCount} đánh giá
              </span>
            ) : (
              <span>Chưa có đánh giá</span>
            )}
          </div>
          <div className="relative z-10 flex shrink-0 items-center gap-2">
            {place.explain ? (
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      aria-label={`Vì sao gợi ý ${place.name}`}
                      onClick={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                      }}
                      className="h-6 gap-1 rounded-full bg-primary/10 px-2 text-xs font-medium text-primary hover:bg-primary/20"
                    >
                      <SparklesIcon className="size-3" aria-hidden="true" />
                      <span>Lý do</span>
                    </Button>
                  }
                />
                <PopoverContent
                  align="end"
                  className="w-64 space-y-2.5 p-3 text-xs"
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{place.explain.model}</span>
                    <Badge variant="secondary" className="text-xs">
                      AI tự train
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{place.explain.summary}</p>
                  <div className="space-y-1.5 pt-0.5">
                    {place.explain.factors.map((factor) => (
                      <div key={factor.label} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-foreground/90">{factor.label}</span>
                          <span className="font-semibold text-primary tabular-nums">
                            {factor.pct}%
                          </span>
                        </div>
                        <Progress value={factor.pct} className="h-1.5" />
                      </div>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            ) : null}
            {distanceKm !== undefined ? (
              <span className="flex items-center gap-0.5 font-semibold text-primary">
                <NavigationIcon className="size-3" aria-hidden="true" />
                {formatDistance(distanceKm)}
              </span>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
