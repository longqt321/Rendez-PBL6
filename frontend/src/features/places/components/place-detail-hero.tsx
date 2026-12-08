import {
  CameraIcon,
  ChevronDownIcon,
  ClockIcon,
  ExpandIcon,
  FolderPlusIcon,
  MapPinIcon,
  MessageCircleIcon,
  NavigationIcon,
  PhoneIcon,
  UsersIcon,
} from "lucide-react"
import type { OpeningHoursDetail } from "@rendez/schema"
import { SurfaceCard } from "@/components/layout/page-primitives"
import { CoverImage } from "@/components/shared/cover-image"
import { placeImageAlt } from "@/components/shared/place-image-alt"
import { SafeImage } from "@/components/shared/safe-image"
import { ShareButton } from "@/components/shared/share-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { SaveToCollectionDialog } from "@/features/collections/components/save-to-collection-dialog"
import { formatCount } from "@/lib/format"
import { categoryLabel } from "../lib/category-meta"
import { formatLocation } from "../lib/format-location"
import { priceLevelAriaLabel, priceLevelLabel } from "../lib/price-level"
import type { Place } from "../types/place"
import { CheckInDialog } from "./check-in-dialog"
import { OpenStatusBadge } from "./place-detail-sections"

interface PlaceDetailHeroProps {
  readonly place: Place
  readonly heroGalleryUrls: string[]
  readonly openState: boolean | null
  readonly openingDetail: OpeningHoursDetail | null
  readonly activeCode: string | null
  readonly isInActiveRoom: boolean
  readonly isProposingToRoom: boolean
  readonly onProposeToRoom: () => void
  readonly onOpenLightbox: (index: number) => void
  readonly onOpenShareFriend: () => void
}

export function PlaceDetailHero({
  place,
  heroGalleryUrls,
  openState,
  openingDetail,
  activeCode,
  isInActiveRoom,
  isProposingToRoom,
  onProposeToRoom,
  onOpenLightbox,
  onOpenShareFriend,
}: PlaceDetailHeroProps) {
  const hasRealImage = Boolean(place.imageUrl)
  const showMosaic = heroGalleryUrls.length >= 3

  return (
    <SurfaceCard padding="none" className="overflow-hidden">
      {showMosaic ? (
        <div className="relative grid grid-cols-1 gap-1.5 bg-muted md:grid-cols-3">
          <div className="relative md:col-span-2">
            <CoverImage
              src={heroGalleryUrls[0]}
              placeholder={place.category}
              name={place.name}
              height={340}
              className="h-64 w-full md:h-[340px]"
              alt={placeImageAlt(place)}
              sizes="(max-width: 768px) 100vw, 66vw"
              priority
            />
          </div>
          <div className="hidden grid-rows-2 gap-1.5 md:grid">
            {heroGalleryUrls.slice(1, 3).map((url, idx) => (
              <Button
                key={url}
                type="button"
                variant="ghost"
                onClick={() => onOpenLightbox(idx + 1)}
                className="group relative h-[167px] w-full overflow-hidden rounded-none bg-muted p-0"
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
            className="absolute top-3 right-3 gap-1.5 bg-background/85 backdrop-blur-sm"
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
            height={320}
            className="w-full"
            alt={placeImageAlt(place)}
            sizes="100vw"
            priority
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/65 via-foreground/15 to-transparent"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="absolute top-3 right-3 gap-1.5 bg-background/85 backdrop-blur-sm"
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

          {/* Mobile Quick Action Bar (lg:hidden) */}
          <div className="flex flex-wrap items-center gap-2 pt-2 lg:hidden">
            <CheckInDialog place={place}>
              <Button size="sm">
                <CameraIcon className="size-4" />
                Check-in
              </Button>
            </CheckInDialog>

            <SaveToCollectionDialog placeId={place.id} placeName={place.name}>
              <Button size="sm" variant="outline">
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

            {activeCode ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isProposingToRoom || isInActiveRoom}
                onClick={onProposeToRoom}
              >
                {isProposingToRoom ? (
                  <Spinner aria-label="Đang đề xuất vào phòng" />
                ) : (
                  <UsersIcon className="size-4" />
                )}
                {isInActiveRoom ? `Trong phòng ${activeCode}` : `Đề xuất phòng ${activeCode}`}
              </Button>
            ) : null}

            <ShareButton title={place.name} url={`/discover/${place.id}`} size="sm" />
            <Button variant="outline" size="sm" onClick={onOpenShareFriend}>
              <MessageCircleIcon className="size-4" />
              Gửi cho bạn
            </Button>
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

        {/* Rating Medallion */}
        <SurfaceCard
          variant="subtle"
          padding="sm"
          className="flex w-full shrink-0 items-center justify-around gap-4 md:w-auto md:justify-start"
        >
          <div className="text-center">
            {place.reviewCount > 0 ? (
              place.reviewCount >= 5 ? (
                <>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="font-display text-2xl font-bold tabular-nums">
                      {place.mustTryCount ?? 0}/{place.reviewCount}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">Phải thử</p>
                </>
              ) : (
                <>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="font-display text-2xl font-bold tabular-nums">
                      {formatCount(place.reviewCount)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">Đánh giá</p>
                </>
              )
            ) : (
              <>
                <span className="font-display text-xl font-bold text-muted-foreground">-</span>
                <p className="text-xs text-muted-foreground">Chưa có đánh giá</p>
              </>
            )}
          </div>
          <div className="h-9 w-px bg-border" aria-hidden="true" />
          <div className="text-center">
            <span
              aria-label={priceLevelAriaLabel(place.priceLevel)}
              className="font-display text-lg font-bold"
            >
              {priceLevelLabel(place.priceLevel)}
            </span>
            <p className="text-xs text-muted-foreground">Mức giá</p>
          </div>
        </SurfaceCard>
      </div>
    </SurfaceCard>
  )
}
