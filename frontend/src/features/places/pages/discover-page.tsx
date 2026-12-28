import { SearchXIcon } from "lucide-react"
import { Link } from "react-router"
import { PageContainer } from "@/components/layout/page-primitives"
import { ErrorState } from "@/components/shared/error-state"
import { LoadMore } from "@/components/shared/load-more"
import { StaggerItem, StaggerList } from "@/components/shared/motion-primitives"
import { SectionHeading } from "@/components/shared/section-heading"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"
import { cn } from "@/lib/utils"
import { DidYouMean } from "../components/did-you-mean"
import { DiscoverToolbar } from "../components/discover-toolbar"
import { OnboardingBanner } from "../components/onboarding-banner"
import { PlaceCard } from "../components/place-card"
import { PlaceCardSkeleton } from "../components/place-card-skeleton"
import { RecommendedSection } from "../components/recommended-section"
import { SuggestPlaceDialog } from "../components/suggest-place-dialog"
import { useDiscoverView } from "../hooks/use-discover-view"

const SKELETON_HEIGHTS = [240, 280, 220, 260, 290, 230]

function getEmptyDescription(room: unknown, district: string, priceMax: string): string {
  let text: string
  if (room) {
    text = "Bộ lọc của phòng đang loại hết kết quả. Thử bỏ một đề xuất trong phòng."
  } else if (district !== "all") {
    text = `Chưa có địa điểm phù hợp tại khu vực ${district}. Thử chọn khu vực khác hoặc xoá bộ lọc.`
  } else {
    text = "Thử bỏ bộ lọc hoặc tìm bằng từ khoá khác."
  }
  if (priceMax !== "all") {
    text += " Thử chọn mức giá cao hơn."
  }
  return text
}

interface DiscoverContentProps {
  readonly view: ReturnType<typeof useDiscoverView>
  readonly sentinelRef: React.Ref<HTMLDivElement>
  readonly heading: string
  readonly isFiltering: boolean
}

function DiscoverContent({ view, sentinelRef, heading, isFiltering }: DiscoverContentProps) {
  const { filters, room } = view

  if (view.isPending) {
    return (
      <ul className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <li key={`skel-discover-${index}`}>
            <PlaceCardSkeleton imageHeight={SKELETON_HEIGHTS[index % SKELETON_HEIGHTS.length]} />
          </li>
        ))}
      </ul>
    )
  }

  if (view.isError) {
    return (
      <ErrorState
        className="mt-10"
        title="Không tải được danh sách địa điểm"
        onRetry={view.refetch}
      />
    )
  }

  if (view.sortedPlaces.length === 0) {
    return (
      <Empty className="mt-10 border border-dashed border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchXIcon />
          </EmptyMedia>
          <EmptyTitle>Không tìm thấy quán ăn phù hợp</EmptyTitle>
          <EmptyDescription>
            {getEmptyDescription(room, filters.district, String(filters.priceMax))}
          </EmptyDescription>
        </EmptyHeader>
        {room ? (
          <Button variant="outline" render={<Link to={`/rooms/${room.code}`} />}>
            Mở phòng lọc nhóm
          </Button>
        ) : (
          <Button variant="outline" onClick={filters.resetAll}>
            Xoá bộ lọc
          </Button>
        )}
      </Empty>
    )
  }

  return (
    <section
      className={cn(
        isFiltering ? "mt-4" : "mt-8",
        "transition-opacity duration-150",
        view.isUpdating && "opacity-65",
      )}
      aria-labelledby="discover-grid-heading"
      aria-busy={view.isUpdating || undefined}
    >
      <SectionHeading id="discover-grid-heading">{heading}</SectionHeading>

      <StaggerList className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {view.placesWithDistance.map(({ place, distanceKm }, index) => (
          <StaggerItem key={place.id} className="cv-card h-full">
            <PlaceCard place={place} distanceKm={distanceKm} priority={index < 3} />
          </StaggerItem>
        ))}
      </StaggerList>

      <LoadMore
        sentinelRef={sentinelRef}
        hasNextPage={view.hasNextPage}
        isFetchingNextPage={view.isFetchingNextPage}
        onLoadMore={view.fetchNextPage}
        loadingLabel="Đang tải thêm địa điểm"
        endMessage="Đã hiển thị hết địa điểm tại Đà Nẵng."
        className="mt-8"
      />
    </section>
  )
}

export function DiscoverPage() {
  const view = useDiscoverView()
  const { filters } = view

  const sentinelRef = useInfiniteScroll({
    hasNextPage: view.hasNextPage,
    isFetchingNextPage: view.isFetchingNextPage,
    fetchNextPage: view.fetchNextPage,
  })

  const hasActiveQuery = filters.query.trim().length > 0
  const isFiltering = hasActiveQuery || filters.activeFilterCount > 0 || filters.sort !== "newest"
  const listHeading = hasActiveQuery
    ? "Kết quả tìm kiếm"
    : isFiltering
      ? "Địa điểm phù hợp"
      : "Tất cả địa điểm"

  return (
    <PageContainer size="wide" className="pt-0 pb-6 md:pt-0 md:pb-6 lg:pt-0 lg:pb-8">
      <h1 className="sr-only">Khám phá địa điểm Đà Nẵng</h1>

      <DiscoverToolbar view={view} mode="grid" />

      {view.meta?.relaxedFilters ? (
        <Alert className="mt-4 border-primary/30 bg-primary/5">
          <AlertTitle className="text-xs font-normal text-foreground">
            Đã tự động mở rộng bộ lọc vì chưa có quán nào khớp đồng thời mọi điều kiện bạn nhập.
          </AlertTitle>
        </Alert>
      ) : null}

      <DidYouMean suggestion={view.meta?.didYouMean} onSelect={filters.commitQueryNow} />

      {!isFiltering ? (
        <>
          <OnboardingBanner />
          <RecommendedSection />
        </>
      ) : null}

      <DiscoverContent
        view={view}
        sentinelRef={sentinelRef}
        heading={listHeading}
        isFiltering={isFiltering}
      />

      {!isFiltering ? (
        <div className="mt-10 flex flex-col items-start justify-between gap-3 rounded-surface border border-dashed border-border bg-muted/20 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-bold text-foreground">
              Quán quen của bạn chưa có trên Rendez?
            </p>
            <p className="text-xs text-muted-foreground">
              Đóng góp địa điểm mới tại Đà Nẵng để cộng đồng cùng khám phá.
            </p>
          </div>
          <SuggestPlaceDialog />
        </div>
      ) : null}
    </PageContainer>
  )
}
