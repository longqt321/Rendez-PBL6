import { useState } from "react"
import { useDebounce } from "@uidotdev/usehooks"
import { ListIcon, SearchXIcon } from "lucide-react"
import { Link } from "react-router"
import { ErrorState } from "@/components/shared/error-state"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Room } from "@/features/rooms/types/room"
import { useIsDesktop } from "@/hooks/use-breakpoint"
import { cn } from "@/lib/utils"
import type { MapBounds } from "../api/get-map-places"
import { DiscoverToolbar } from "../components/discover-toolbar"
import { PlaceCard } from "../components/place-card"
import { PlacesMap } from "../components/places-map"
import { useDiscoverView } from "../hooks/use-discover-view"
import { useMapPlaces } from "../hooks/use-map-places"
import type { Place } from "../types/place"

interface MapContentProps {
  readonly view: ReturnType<typeof useDiscoverView>
  readonly mapQuery: ReturnType<typeof useMapPlaces>
  readonly mapPlaces: Place[]
  readonly selectedPlaceId: string | null
  readonly onSelectPlace: (place: Place) => void
  readonly onClearSelection: () => void
  readonly setRawBounds: (bounds: MapBounds | null) => void
  readonly fitKey: string
  readonly isNearbyActive: boolean
  readonly needsRefit: boolean
  readonly isEmptyViewport: boolean
  readonly selectedDistrict?: string
  readonly onFitApplied: () => void
  readonly hasBottomSheet: boolean
  readonly room?: Room
}

function MapContent({
  view,
  mapQuery,
  mapPlaces,
  selectedPlaceId,
  onSelectPlace,
  onClearSelection,
  setRawBounds,
  fitKey,
  isNearbyActive,
  needsRefit,
  isEmptyViewport,
  selectedDistrict,
  onFitApplied,
  hasBottomSheet,
  room,
}: MapContentProps) {
  if (mapQuery.isError) {
    return (
      <div className="flex h-full items-center justify-center px-4">
        <ErrorState
          title="Không tải được địa điểm trong vùng xem"
          onRetry={() => {
            mapQuery.refetch().catch(() => {})
          }}
        />
      </div>
    )
  }

  const hasConfirmedNoFilterMatches =
    needsRefit &&
    !mapQuery.isPending &&
    !mapQuery.isFetching &&
    !mapQuery.isPlaceholderData &&
    mapPlaces.length === 0

  if (hasConfirmedNoFilterMatches) {
    return (
      <div className="flex h-full items-center justify-center px-4">
        <Empty className="max-w-md border border-dashed border-border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Không có địa điểm nào trên bản đồ</EmptyTitle>
            <EmptyDescription>
              {room
                ? "Bộ lọc của phòng đang loại hết kết quả. Thử bỏ một đề xuất trong phòng."
                : "Thử bỏ bộ lọc hoặc tìm bằng từ khoá khác."}
            </EmptyDescription>
          </EmptyHeader>
          {room ? (
            <Button variant="outline" render={<Link to={`/rooms/${room.code}`} />}>
              Mở phòng lọc nhóm
            </Button>
          ) : (
            <Button variant="outline" onClick={view.filters.resetAll}>
              Xoá bộ lọc
            </Button>
          )}
        </Empty>
      </div>
    )
  }

  return (
    <PlacesMap
      places={mapPlaces}
      selectedPlaceId={selectedPlaceId}
      onSelectPlace={onSelectPlace}
      onClearSelection={onClearSelection}
      activeCategory={view.filters.category}
      onCategorySelect={view.filters.setCategory}
      userCoordinates={view.coordinates}
      height="h-full"
      className="rounded-none border-0"
      onViewportChange={setRawBounds}
      isPlacesLoading={mapQuery.isPending || mapQuery.isFetching}
      isPlaceholderData={mapQuery.isPlaceholderData}
      isEmptyViewport={isEmptyViewport}
      selectedDistrict={selectedDistrict}
      onFitApplied={onFitApplied}
      totalPlaces={mapQuery.data?.total}
      fitKey={fitKey}
      isNearbyActive={isNearbyActive}
      hasBottomSheet={hasBottomSheet}
    />
  )
}

export function MapPage() {
  const isDesktop = useIsDesktop()
  const view = useDiscoverView({ fetchList: false })
  const { room } = view
  const [rawBounds, setRawBounds] = useState<MapBounds | null>(null)
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null)
  const bounds = useDebounce(rawBounds, 300)

  const filterKey = [
    view.serverFilters.category,
    view.serverFilters.district ?? "all",
    view.serverFilters.query,
    view.serverFilters.priceMax ?? "all",
    view.serverFilters.openNow ? "open" : "any",
    JSON.stringify(view.serverFilters.room ?? null),
  ].join("|")
  const isNearbyActive = view.filters.isNearbyActive
  const sourceKey = view.selectedSourceKey ?? "auto"
  const hasCoordsKey = view.coordinates ? "1" : "0"
  const fitKey = `${filterKey}|${isNearbyActive ? "nearby" : "all"}|${sourceKey}|${isNearbyActive ? hasCoordsKey : "0"}`

  const [fittedKey, setFittedKey] = useState<string | null>(null)
  const needsRefit = fittedKey !== fitKey
  const boundsReady = fittedKey === fitKey && rawBounds !== null && bounds !== null
  const effectiveBounds = needsRefit || !boundsReady ? null : bounds

  const mapQuery = useMapPlaces(view.serverFilters, effectiveBounds, {
    allowUnbounded: needsRefit || !boundsReady,
  })
  const mapPlaces = mapQuery.data?.items ?? []
  const selectedDistrict =
    !room && view.filters.district !== "all" ? view.filters.district : undefined
  const isEmptyViewport =
    bounds !== null && !needsRefit && !mapQuery.isFetching && mapPlaces.length === 0
  const [snapPoint, setSnapPoint] = useState<string | number | null>("117px")

  const mapElement = (
    <MapContent
      view={view}
      mapQuery={mapQuery}
      mapPlaces={mapPlaces}
      selectedPlaceId={selectedPlaceId}
      onSelectPlace={(place) => setSelectedPlaceId(place.id)}
      onClearSelection={() => setSelectedPlaceId(null)}
      setRawBounds={setRawBounds}
      fitKey={fitKey}
      isNearbyActive={isNearbyActive}
      needsRefit={needsRefit}
      isEmptyViewport={isEmptyViewport}
      selectedDistrict={selectedDistrict}
      onFitApplied={() => {
        setRawBounds(null)
        setFittedKey(fitKey)
      }}
      hasBottomSheet={!isDesktop}
      room={room}
    />
  )

  return (
    <div className="-mb-20 flex h-[calc(100dvh-3.5625rem-3.8125rem-env(safe-area-inset-bottom))] w-full flex-col overflow-hidden md:h-[calc(100dvh-4.05rem-3.8125rem-env(safe-area-inset-bottom))] lg:relative lg:mb-0 lg:flex lg:h-[calc(100dvh-4.05rem)] lg:flex-col">
      <h1 className="sr-only">Bản đồ địa điểm Đà Nẵng</h1>

      <DiscoverToolbar
        view={view}
        mode="map"
        className="static mx-0 shrink-0 lg:mx-0"
        totalOverride={mapQuery.data?.total}
        placesOverride={mapPlaces}
        isLoadingOverride={mapQuery.isFetching}
      />

      {isDesktop ? (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(360px,42%)_1fr]">
          <aside
            aria-label="Danh sách địa điểm trong vùng bản đồ"
            className="flex min-h-0 flex-col border-r border-border bg-background"
          >
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">
                {mapPlaces.length} địa điểm trong vùng nhìn
              </span>
              {selectedPlaceId ? (
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  onClick={() => setSelectedPlaceId(null)}
                  className="h-auto p-0 text-xs"
                >
                  Bỏ chọn
                </Button>
              ) : null}
            </div>
            <ScrollArea className="min-h-0 flex-1">
              <div
                role="region"
                aria-label="Danh sách địa điểm trong vùng bản đồ"
                className="space-y-3 p-3.5"
              >
                {mapPlaces.length === 0 && !mapQuery.isFetching ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    Kéo hoặc thu nhỏ bản đồ để xem thêm quán trong khu vực.
                  </p>
                ) : (
                  mapPlaces.map((place) => (
                    <div
                      key={place.id}
                      onMouseEnter={() => setSelectedPlaceId(place.id)}
                      className={cn(
                        "rounded-surface transition-shadow",
                        selectedPlaceId === place.id && "ring-2 ring-primary ring-offset-2",
                      )}
                    >
                      <PlaceCard place={place} variant="horizontal" />
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </aside>
          <div className="relative min-h-0 flex-1">{mapElement}</div>
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          {mapElement}
          <Drawer
            open
            modal={false}
            showSwipeHandle
            snapPoints={["117px", 0.55, 0.88]}
            snapPoint={snapPoint}
            onSnapPointChange={setSnapPoint}
          >
            <DrawerContent
              viewportClassName="z-20"
              className="z-20 bg-background pb-[calc(3.8125rem+env(safe-area-inset-bottom))] shadow-(--shadow-floating) [--bleed:0px]"
            >
              <DrawerHeader className="px-4 py-2 text-left">
                <DrawerTitle className="flex items-center gap-2 text-xs font-semibold">
                  <ListIcon className="size-4 text-primary" aria-hidden="true" />
                  <span className="tabular-nums">Xem {mapPlaces.length} địa điểm trong vùng</span>
                </DrawerTitle>
              </DrawerHeader>
              <ScrollArea className="min-h-0 flex-1 border-t border-border/60">
                <div
                  role="region"
                  aria-label="Danh sách địa điểm trên bản đồ"
                  className="space-y-2.5 p-3"
                >
                  {mapPlaces.length === 0 && !mapQuery.isFetching ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Kéo hoặc thu nhỏ bản đồ để xem thêm quán trong khu vực.
                    </p>
                  ) : (
                    mapPlaces.map((place) => (
                      <PlaceCard key={place.id} place={place} variant="horizontal" />
                    ))
                  )}
                </div>
              </ScrollArea>
            </DrawerContent>
          </Drawer>
        </div>
      )}
    </div>
  )
}
