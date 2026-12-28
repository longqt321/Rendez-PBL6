import {
  CameraIcon,
  ChevronDownIcon,
  ClockIcon,
  ExpandIcon,
  FolderPlusIcon,
  MapPinIcon,
  NavigationIcon,
  PhoneIcon,
} from "lucide-react"
import type { OpeningHoursDetail } from "@rendez/schema"
import { SurfaceCard } from "@/components/layout/page-primitives"
import { CoverImage } from "@/components/shared/cover-image"
import { placeImageAlt } from "@/components/shared/place-image-alt"
import { formatRating } from "@/lib/format"
import { SafeImage } from "@/components/shared/safe-image"
import { ShareButton } from "@/components/shared/share-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SaveToCollectionDialog } from "@/features/collections/components/save-to-collection-dialog"
import { categoryLabel } from "../lib/category-meta"
import { formatLocation } from "../lib/format-location"
import { priceLevelAriaLabel, priceLevelLabel } from "../lib/price-level"
import { ratingDisplay } from "../lib/rating"
import type { Place } from "../types/place"
import { CheckInDialog } from "./check-in-dialog"
import { OpenStatusBadge } from "./place-detail-sections"

interface PlaceDetailHeroProps {
  readonly place: Place
  readonly heroGalleryUrls: string[]
  readonly openState: boolean | null
  readonly openingDetail: OpeningHoursDetail | null
  readonly onOpenLightbox: (index: number) => void
}

export function PlaceDetailHero({
  place,
  heroGalleryUrls,
  openState,
  openingDetail,
  onOpenLightbox,
}: PlaceDetailHeroProps) {
  const hasRealImage = Boolean(place.imageUrl)
  const showMosaic = heroGalleryUrls.length >= 2
  const hasSecondColumn = heroGalleryUrls.length >= 3

  return (
    <SurfaceCard padding="none" className="overflow-hidden">
      {showMosaic ? (
        <div className="relative grid grid-cols-1 gap-1.5 bg-muted md:grid-cols-3">
          <div className="relative md:col-span-2">
            <CoverImage
              src={heroGalleryUrls[0]}
              placeholder={place.category}
              name={place.name}
              className="h-72 w-full md:h-[380px]"
              alt={placeImageAlt(place)}
              sizes="(max-width: 768px) 100vw, 66vw"
              priority
              blurredBackdrop
            />
          </div>
          <div
            className={`hidden gap-1.5 md:grid ${hasSecondColumn ? "grid-rows-2" : "grid-rows-1"}`}
          >
            {heroGalleryUrls.slice(1, 3).map((url, idx) => (
              <Button
                key={url}
                type="button"
                variant="ghost"
                onClick={() => onOpenLightbox(idx + 1)}
                className={`group relative w-full overflow-hidden rounded-none bg-muted p-0 ${hasSecondColumn ? "h-[167px]" : "h-[380px]"}`}
                aria-label={`Xem ảnh ${idx + 2} của ${place.name}`}
              >
                <SafeImage
                  src={url}
                  alt={`${place.name} - ảnh ${idx + 2}`}
                  className="size-full transition-transform duration-300 group-hover:scale-105"
                />
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="absolute top-3 right-3 z-10 gap-1.5 bg-background/85 backdrop-blur-sm"
            onClick={() => onOpenLightbox(0)}
          >
            <ExpandIcon className="size-3.5" aria-hidden="true" />
            Xem tất cả ({heroGalleryUrls.length})
          </Button>
        </div>
      ) : hasRealImage ? (
        <div className="relative">
          <CoverImage
            src={place.imageUrl}
            placeholder={place.category}
            name={place.name}
            className="h-72 w-full sm:h-96"
            alt={placeImageAlt(place)}
            sizes="100vw"
            priority
            blurredBackdrop
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-foreground/45 via-transparent to-transparent"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="absolute top-3 right-3 z-10 gap-1.5 bg-background/85 backdrop-blur-sm"
              onClick={() => onOpenLightbox(0)}
            >
              <ExpandIcon className="size-3.5" aria-hidden="true" />
              Xem ảnh lớn
            </Button>
          </CoverImage>
        </div>
      ) : (
        <CoverImage
          placeholder={place.category}
          name={place.name}
          height={168}
          className="w-full"
          alt={placeImageAlt(place)}
        />
      )}

      <div className="flex flex-col gap-4 p-5 sm:p-6 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{categoryLabel(place.category)}</Badge>
            {place.district ? <Badge variant="outline">{place.district}</Badge> : null}
            {place.status === "closed" ? <Badge variant="destructive">Đã đóng cửa</Badge> : null}
            <OpenStatusBadge openState={openState} detail={openingDetail} />
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {place.name}
          </h1>

          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPinIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{formatLocation(place.address, place.city)}</span>
          </p>

          {place.openingHours || place.phone ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {place.openingHours ? (
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto p-0 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-foreground"
                      >
                        <ClockIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span>
                          {place.openingHours
                            .replace(/\bMo-Su\b/g, "T2–CN")
                            .replace(/\bMo-Fr\b/g, "T2–T6")
                            .replace(/\bSa-Su\b/g, "T7–CN")}
                        </span>
                        <ChevronDownIcon className="size-3 opacity-70" aria-hidden="true" />
                      </Button>
                    }
                  />
                  <PopoverContent className="w-64 p-3 text-xs" align="start">
                    <p className="mb-2 font-semibold">Lịch mở cửa trong tuần</p>
                    <div className="space-y-1">
                      {openingDetail?.weeklySchedule.map((item) => (
                        <div
                          key={item.dayLabel}
                          className={`flex justify-between py-0.5 ${item.isToday ? "font-medium text-primary" : "text-muted-foreground"}`}
                        >
                          <span>{item.dayLabel}</span>
                          <span>{item.hours}</span>
                        </div>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              ) : null}
              {place.phone ? (
                <a
                  href={`tel:${place.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                >
                  <PhoneIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{place.phone}</span>
                </a>
              ) : null}
            </div>
          ) : null}

          {place.description ? (
            <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {place.description}
            </p>
          ) : null}

          <div className="hidden flex-wrap items-center gap-2 pt-2 lg:flex">
            <CheckInDialog place={place}>
              <Button size="sm">
                <CameraIcon className="size-4" />
                Check-in
              </Button>
            </CheckInDialog>

            <SaveToCollectionDialog placeId={place.id} placeName={place.name}>
              <Button size="sm" variant="outline" aria-label="Lưu vào bộ sưu tập">
                <FolderPlusIcon className="size-4" />
                Lưu
              </Button>
            </SaveToCollectionDialog>

            {place.lat && place.lng ? (
              <Button
                size="sm"
                variant="outline"
                render={
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <NavigationIcon className="size-4 text-primary" />
                    Chỉ đường
                  </a>
                }
              />
            ) : null}

            <ShareButton title={place.name} url={`/discover/${place.id}`} size="sm" />
          </div>

          {place.tags.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {place.tags.map((tag) => (
                <li key={tag}>
                  <Badge variant="outline" className="font-normal">
                    #{tag}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <SurfaceCard
          variant="subtle"
          padding="sm"
          className="flex w-full shrink-0 items-center justify-around gap-4 md:w-auto md:justify-start"
        >
          {(() => {
            const rating = ratingDisplay(place)
            if (rating.count === 0) {
              return (
                <div className="text-center">
                  <p className="font-display text-sm font-bold text-muted-foreground">
                    Chưa có đánh giá
                  </p>
                  <p className="text-xs text-muted-foreground">Hãy là người đầu tiên</p>
                </div>
              )
            }
            if (!rating.trusted || rating.score === null) {
              return (
                <div className="text-center">
                  <p className="font-display text-sm font-bold">Chưa đủ đánh giá</p>
                  <p className="text-xs text-muted-foreground">{rating.count} đánh giá</p>
                </div>
              )
            }
            return (
              <div className="text-center">
                <p className="font-display text-2xl font-bold tabular-nums">
                  {formatRating(rating.score)} ★
                </p>
                <p className="text-xs text-muted-foreground">từ {rating.count} đánh giá</p>
              </div>
            )
          })()}
          <div className="h-9 w-px bg-border" aria-hidden="true" />
          <div className="text-center">
            <span
              aria-label={priceLevelAriaLabel(place.priceLevel)}
              className="font-display text-lg font-bold"
            >
              {priceLevelLabel(place.priceLevel)}
            </span>
            <p className="text-xs text-muted-foreground">Giá ước tính/người</p>
          </div>
        </SurfaceCard>
      </div>

      <div className="fixed inset-x-0 bottom-16 z-40 flex items-center gap-2 border-t border-border bg-background/95 p-2.5 shadow-lg backdrop-blur-sm lg:hidden">
        {place.lat && place.lng ? (
          <Button
            size="sm"
            className="flex-1 justify-center"
            render={
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <NavigationIcon className="size-4" />
                Chỉ đường
              </a>
            }
          />
        ) : null}
        <SaveToCollectionDialog placeId={place.id} placeName={place.name}>
          <Button size="sm" variant="outline" className="flex-1 justify-center">
            <FolderPlusIcon className="size-4" />
            Lưu
          </Button>
        </SaveToCollectionDialog>
        {place.phone ? (
          <Button
            size="sm"
            variant="outline"
            className="justify-center"
            render={<a href={`tel:${place.phone.replace(/\s+/g, "")}`} aria-label="Gọi quán" />}
          >
            <PhoneIcon className="size-4" />
          </Button>
        ) : null}
        <CheckInDialog place={place}>
          <Button size="sm" variant="outline" className="justify-center">
            <CameraIcon className="size-4" />
            Check-in
          </Button>
        </CheckInDialog>
      </div>
    </SurfaceCard>
  )
}
