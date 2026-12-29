import { useCallback, useEffect, useRef, useState } from "react"
import L from "leaflet"
import { LayersIcon, XIcon } from "lucide-react"
import { useMap, useMapEvents } from "react-leaflet"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"
import type { MapBounds } from "../../api/get-map-places"
import { CATEGORY_META } from "../../lib/category-meta"
import { DANANG_DISTRICT_CENTERS } from "../../lib/danang-districts"
import type { Place, PlaceCategory } from "../../types/place"

export function MapBoundsUpdater({
  places,
  userCoordinates,
  fitKey,
  isNearbyActive = false,
  isPlacesLoading,
  isPlaceholderData,
  selectedDistrict,
  onFitApplied,
}: Readonly<{
  places: Place[]
  userCoordinates?: { lat: number; lng: number } | null
  fitKey?: string
  isNearbyActive?: boolean
  isPlacesLoading?: boolean
  isPlaceholderData?: boolean
  selectedDistrict?: string
  onFitApplied?: () => void
}>) {
  const map = useMap()
  const fittedKeyRef = useRef<string | null>(null)
  const onFitAppliedRef = useRef(onFitApplied)
  useEffect(() => {
    onFitAppliedRef.current = onFitApplied
  })

  useEffect(() => {
    if (isPlaceholderData || isPlacesLoading) return

    if (fittedKeyRef.current === fitKey) return

    const hasValidUserCoords =
      userCoordinates &&
      userCoordinates.lat >= 15.95 &&
      userCoordinates.lat <= 16.2 &&
      userCoordinates.lng >= 108.05 &&
      userCoordinates.lng <= 108.35

    if (isNearbyActive && !selectedDistrict && hasValidUserCoords) {
      fittedKeyRef.current = fitKey ?? null
      onFitAppliedRef.current?.()
      map.flyTo([userCoordinates.lat, userCoordinates.lng], 15, { duration: 0.6 })
      return
    }

    const validPlaces = places.filter((p) => p.lat !== undefined && p.lng !== undefined)
    const points: [number, number][] = validPlaces.map((p) => [p.lat!, p.lng!])
    if (points.length === 0) {
      const center = selectedDistrict ? DANANG_DISTRICT_CENTERS[selectedDistrict] : undefined
      fittedKeyRef.current = fitKey ?? null
      onFitAppliedRef.current?.()
      if (center) {
        map.flyTo(center, 13, { duration: 0.6 })
      }
      return
    }

    if (
      !selectedDistrict &&
      userCoordinates &&
      userCoordinates.lat >= 15.95 &&
      userCoordinates.lat <= 16.2 &&
      userCoordinates.lng >= 108.05 &&
      userCoordinates.lng <= 108.35
    ) {
      points.push([userCoordinates.lat, userCoordinates.lng])
    }

    fittedKeyRef.current = fitKey ?? null
    onFitAppliedRef.current?.()
    const firstPoint = points[0]
    if (points.length === 1 && firstPoint) {
      map.flyTo(firstPoint, 16, { duration: 0.6 })
    } else {
      const bounds = L.latLngBounds(points)
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: false })
    }
  }, [
    fitKey,
    isNearbyActive,
    userCoordinates,
    places,
    isPlacesLoading,
    isPlaceholderData,
    selectedDistrict,
    map,
  ])

  return null
}

export function ViewportReporter({
  onChange,
}: Readonly<{ onChange: (bounds: MapBounds) => void }>) {
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  const map = useMap()
  const emit = useCallback(() => {
    const b = map.getBounds()
    onChangeRef.current({
      minLat: b.getSouth(),
      minLng: b.getWest(),
      maxLat: b.getNorth(),
      maxLng: b.getEast(),
    })
  }, [map])

  useMapEvents({ moveend: emit, zoomend: emit })

  useEffect(() => {
    emit()
  }, [emit])

  return null
}

export function MapCategoryLegend({
  activeCategory = "all",
  onCategorySelect,
  hasBottomSheet = false,
}: Readonly<{
  activeCategory?: PlaceCategory | "all"
  onCategorySelect?: (category: PlaceCategory | "all") => void
  hasBottomSheet?: boolean
}>) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div
      className={cn(
        "absolute right-3 z-1000 flex flex-col items-end gap-1.5 sm:top-auto sm:bottom-3",
        hasBottomSheet ? "bottom-20" : "bottom-14",
      )}
    >
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="h-9 gap-1.5 px-2.5 text-xs shadow-md backdrop-blur sm:hidden"
        aria-expanded={mobileOpen}
        aria-label={mobileOpen ? "Đóng chú giải loại hình" : "Mở chú giải loại hình"}
        onClick={() => setMobileOpen((open) => !open)}
      >
        {mobileOpen ? (
          <XIcon className="size-3.5" aria-hidden="true" />
        ) : (
          <LayersIcon className="size-3.5" aria-hidden="true" />
        )}
        Chú giải
      </Button>

      <div
        className={cn(
          "flex-col gap-1 rounded-surface border border-border/80 bg-background/92 p-2 text-xs shadow-(--shadow-raised) backdrop-blur-md sm:flex",
          mobileOpen ? "flex" : "hidden",
        )}
      >
        {Object.entries(CATEGORY_META).map(([category, meta]) => {
          const cat = category as PlaceCategory
          const isSelected = activeCategory === cat
          const isDimmed = activeCategory !== "all" && !isSelected

          if (onCategorySelect) {
            return (
              <Toggle
                key={category}
                size="sm"
                pressed={isSelected}
                onPressedChange={() => onCategorySelect(isSelected ? "all" : cat)}
                className={cn(
                  "h-auto justify-start gap-2 rounded-control px-2 py-1 text-left text-xs font-normal transition-colors hover:bg-muted aria-pressed:bg-primary/12 aria-pressed:font-semibold aria-pressed:text-primary",
                  isDimmed && "opacity-55",
                )}
              >
                <span
                  className="inline-block size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.label}
              </Toggle>
            )
          }

          return (
            <span key={category} className="flex items-center gap-1.5 px-1 py-0.5">
              <span
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              {meta.label}
            </span>
          )
        })}
      </div>
    </div>
  )
}

export function PlacesSummaryText({
  isLoading,
  validCount,
  totalCount,
  compact,
}: Readonly<{ isLoading?: boolean; validCount: number; totalCount?: number; compact?: boolean }>) {
  if (isLoading && validCount === 0) {
    return <span>{compact ? "Đang tải…" : "Đang tải địa điểm trong vùng xem…"}</span>
  }
  if (totalCount !== undefined && totalCount > validCount) {
    return (
      <span>
        {compact
          ? `${validCount}/${totalCount} · Zoom để xem hết`
          : `Đang hiển thị ${validCount}/${totalCount} địa điểm trong vùng xem, zoom sát hơn để xem hết`}
      </span>
    )
  }
  return (
    <span>
      {compact ? `${validCount} địa điểm` : `Đang hiển thị ${validCount} địa điểm trong vùng xem`}
    </span>
  )
}
