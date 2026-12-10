import { useEffect, useMemo, useState } from "react"
import "leaflet/dist/leaflet.css"
import { useMeasure } from "@uidotdev/usehooks"
import escapeHtml from "escape-html"
import L from "leaflet"
import { CrosshairIcon, LocateFixedIcon, MapPinIcon, NavigationIcon } from "lucide-react"
import { useTheme } from "next-themes"
import { MapContainer, Marker, Popup, useMap, useMapEvents } from "react-leaflet"
import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ResilientTileLayer } from "@/features/places/components/resilient-tile-layer"
import { DANANG_CENTER } from "@/lib/constants"
import { formatDistance, formatInitials } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ScoredCandidate } from "../lib/room-scoring"
import type { RoomMeetingPoint, RoomRecommendedItem } from "../hooks/use-room-recommendations"
import type { RoomMember } from "../types/room"

interface RoomGroupMapProps {
  readonly members: readonly RoomMember[]
  readonly scoredCandidates: readonly ScoredCandidate[]
  readonly recommendedItems?: readonly RoomRecommendedItem[]
  readonly meetingPoint?: RoomMeetingPoint | null
  readonly selectedPlaceId: string | null
  readonly isMember: boolean
  readonly onSelectPlace: (placeId: string | null) => void
  readonly onPickMyLocation: (coords: { lat: number; lng: number }) => Promise<void>
  readonly onUseDeviceLocation: () => void
  readonly isLocating?: boolean
  readonly className?: string
}

function createMemberIcon(member: RoomMember): L.DivIcon {
  const safeName = escapeHtml(member.displayName)
  const safeInitials = escapeHtml(formatInitials(member.displayName))
  const safeAvatar = member.avatarUrl ? escapeHtml(member.avatarUrl) : null

  const avatarHtml = safeAvatar
    ? `<img src="${safeAvatar}" alt="" class="size-6 rounded-full object-cover" />`
    : `<span class="flex size-6 items-center justify-center rounded-full text-xs font-bold ${
        member.isMe
          ? "bg-primary text-primary-foreground"
          : "bg-secondary text-secondary-foreground"
      }">${safeInitials}</span>`

  const html = `
    <div class="inline-flex items-center gap-1.5 rounded-full border px-1.5 py-0.5 shadow-md backdrop-blur ${
      member.isMe
        ? "border-primary bg-card text-foreground ring-2 ring-primary/30"
        : "border-border bg-card/95 text-foreground"
    }" style="transform: translate(-50%, -100%); white-space: nowrap;">
      ${avatarHtml}
      <span class="max-w-24 truncate pr-1 text-xs font-semibold">${safeName}</span>
    </div>
  `
  return L.divIcon({
    html,
    className: "rendez-member-pin",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

function createCandidateIcon(rank: number, conflictCount: number, isSelected: boolean): L.DivIcon {
  const bgClass =
    conflictCount === 0
      ? "bg-primary text-primary-foreground border-primary-foreground/30"
      : "bg-destructive text-destructive-foreground border-destructive-foreground/30"

  const html = `
    <div class="flex items-center justify-center rounded-full border-2 font-bold text-xs shadow-md transition-transform ${bgClass} ${
      isSelected ? "size-9 scale-110 ring-4 ring-primary/30" : "size-7"
    }" style="transform: translate(-50%, -50%);">
      #${rank}
    </div>
  `
  return L.divIcon({
    html,
    className: "rendez-candidate-pin",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

function MapViewportController({
  points,
  focusCoords,
}: {
  readonly points: readonly [number, number][]
  readonly focusCoords: [number, number] | null
}) {
  const map = useMap()

  useEffect(() => {
    if (focusCoords) {
      map.flyTo(focusCoords, Math.max(map.getZoom(), 15), { duration: 0.45 })
      return
    }
    if (points.length === 0) return
    const firstPoint = points[0]
    if (points.length === 1 && firstPoint) {
      map.setView(firstPoint, 14)
      return
    }
    const bounds = L.latLngBounds(points.map(([lat, lng]) => L.latLng(lat, lng)))
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 })
  }, [map, points, focusCoords])

  return null
}

function MapSizeSync({
  width,
  height,
}: {
  readonly width: number | null
  readonly height: number | null
}) {
  const map = useMap()

  useEffect(() => {
    if (width && height) {
      map.invalidateSize()
    }
  }, [map, width, height])

  return null
}

function MapClickPinHandler({
  enabled,
  onPick,
}: {
  readonly enabled: boolean
  readonly onPick: (coords: { lat: number; lng: number }) => void
}) {
  useMapEvents({
    click(e) {
      if (!enabled) return
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

export function RoomGroupMap({
  members,
  scoredCandidates,
  recommendedItems,
  meetingPoint,
  selectedPlaceId,
  isMember,
  onSelectPlace,
  onPickMyLocation,
  onUseDeviceLocation,
  isLocating = false,
  className,
}: RoomGroupMapProps) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [pinMode, setPinMode] = useState(false)
  const [measureRef, { width, height }] = useMeasure<HTMLDivElement>()

  const locatedMembers = useMemo(
    () => members.filter((m) => m.lat != null && m.lng != null),
    [members],
  )
  const locatedCandidates = useMemo(() => {
    if (recommendedItems && recommendedItems.length > 0) {
      return recommendedItems
        .map((rec, idx) => ({
          rank: idx + 1,
          place: rec.place,
          conflictCount: rec.excludedCount,
          avgDistanceKm: rec.avgDistanceKm,
          maxDistanceKm: rec.maxDistanceKm,
          reasons: rec.reasons,
          scoredItem: null as ScoredCandidate | null,
        }))
        .filter((entry) => entry.place.lat != null && entry.place.lng != null)
    }
    return scoredCandidates
      .map((item, idx) => ({
        rank: idx + 1,
        place: item.candidate.place,
        conflictCount: item.conflicts.length,
        avgDistanceKm: item.avgDistanceKm,
        maxDistanceKm: item.maxDistanceKm,
        reasons: [] as string[],
        scoredItem: item,
      }))
      .filter((entry) => entry.place.lat != null && entry.place.lng != null)
  }, [recommendedItems, scoredCandidates])

  const allPoints = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [
      ...locatedMembers.map((m): [number, number] => [m.lat!, m.lng!]),
      ...locatedCandidates.map((entry): [number, number] => [entry.place.lat!, entry.place.lng!]),
    ]
    if (meetingPoint) pts.push([meetingPoint.lat, meetingPoint.lng])
    return pts
  }, [locatedMembers, locatedCandidates, meetingPoint])

  const focusCoords = useMemo<[number, number] | null>(() => {
    if (!selectedPlaceId) return null
    const found = locatedCandidates.find((entry) => entry.place.id === selectedPlaceId)
    if (!found) return null
    return [found.place.lat!, found.place.lng!]
  }, [selectedPlaceId, locatedCandidates])

  const meMember = members.find((m) => m.isMe)
  const hasMyLocation = meMember?.lat != null && meMember?.lng != null

  return (
    <div
      ref={measureRef}
      className={cn(
        "relative overflow-hidden rounded-surface border border-border bg-muted/30",
        pinMode && "cursor-crosshair",
        className,
      )}
    >
      <MapContainer
        center={[DANANG_CENTER.lat, DANANG_CENTER.lng]}
        zoom={13}
        scrollWheelZoom
        className={cn("z-0 h-full w-full", isDark && "map-tiles-dark")}
      >
        <ResilientTileLayer />
        <MapSizeSync width={width} height={height} />
        <MapViewportController points={allPoints} focusCoords={focusCoords} />
        <MapClickPinHandler
          enabled={pinMode && isMember}
          onPick={(coords) => {
            setPinMode(false)
            void onPickMyLocation(coords)
          }}
        />

        {locatedMembers.map((member) => (
          <Marker
            key={`member-${member.id}`}
            position={[member.lat!, member.lng!]}
            icon={createMemberIcon(member)}
            zIndexOffset={member.isMe ? 600 : 400}
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <p className="font-semibold">
                  {member.displayName} {member.isMe ? "(Bạn)" : ""}
                </p>
                {member.locationLabel ? (
                  <p className="text-muted-foreground">{member.locationLabel}</p>
                ) : null}
              </div>
            </Popup>
          </Marker>
        ))}

        {meetingPoint ? (
          <Marker
            position={[meetingPoint.lat, meetingPoint.lng]}
            icon={L.divIcon({
              html: `<div class="flex items-center gap-1.5 rounded-full border-2 border-primary bg-background px-2.5 py-0.5 text-xs font-bold text-primary shadow-md" style="transform: translate(-50%, -50%); white-space: nowrap;"><span class="size-2 rounded-full bg-primary"></span>Điểm trung tâm</div>`,
              className: "rendez-meeting-pin",
              iconSize: [0, 0],
              iconAnchor: [0, 0],
            })}
            zIndexOffset={550}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-semibold">Điểm hẹn trung tâm nhóm</p>
                <p className="text-muted-foreground">
                  Tính từ vị trí của {locatedMembers.length} thành viên
                </p>
              </div>
            </Popup>
          </Marker>
        ) : null}

        {locatedCandidates.map((entry) => {
          const place = entry.place
          const { rank, conflictCount, avgDistanceKm, maxDistanceKm, reasons, scoredItem } = entry
          const isSelected = selectedPlaceId === place.id
          return (
            <Marker
              key={`place-${place.id}`}
              position={[place.lat!, place.lng!]}
              icon={createCandidateIcon(rank, conflictCount, isSelected)}
              zIndexOffset={isSelected ? 500 : 200}
              eventHandlers={{
                click: () => onSelectPlace(place.id),
              }}
            >
              <Popup>
                <div className="min-w-48 space-y-2 text-xs">
                  <div>
                    <p className="text-sm font-bold">
                      #{rank} · {place.name}
                    </p>
                    <p className="text-muted-foreground">{place.address}</p>
                  </div>

                  {reasons.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {reasons.map((r) => (
                        <Badge key={r} variant="secondary" className="text-xs">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {avgDistanceKm !== null ? (
                    <p className="text-muted-foreground">
                      TB {formatDistance(avgDistanceKm)}
                      {maxDistanceKm !== null ? ` · Xa nhất ${formatDistance(maxDistanceKm)}` : ""}
                    </p>
                  ) : null}

                  {scoredItem && scoredItem.distances.length > 0 ? (
                    <div className="space-y-0.5 border-t border-border pt-1.5">
                      <p className="font-semibold text-muted-foreground">Khoảng cách:</p>
                      {scoredItem.distances.map((d) => (
                        <p key={d.memberId}>
                          {d.displayName}: <strong>{formatDistance(d.distanceKm)}</strong>
                        </p>
                      ))}
                    </div>
                  ) : null}

                  <Button
                    size="xs"
                    className="w-full"
                    nativeButton={false}
                    render={<Link to={`/discover/${place.id}`} />}
                  >
                    <NavigationIcon className="size-3" aria-hidden="true" />
                    Xem chi tiết quán
                  </Button>
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>

      {isMember ? (
        <div className="pointer-events-none absolute top-3 right-3 z-[400] flex flex-wrap justify-end gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={pinMode ? "default" : "secondary"}
            className="pointer-events-auto shadow-md"
            onClick={() => setPinMode((prev) => !prev)}
          >
            <CrosshairIcon className="size-3.5" aria-hidden="true" />
            {pinMode ? "Đang chọn trên bản đồ..." : "Chạm bản đồ đặt vị trí"}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="secondary"
            className="pointer-events-auto shadow-md"
            disabled={isLocating}
            onClick={onUseDeviceLocation}
          >
            <LocateFixedIcon className="size-3.5" aria-hidden="true" />
            {hasMyLocation ? "Cập nhật GPS" : "Chia sẻ vị trí"}
          </Button>
        </div>
      ) : null}

      {pinMode ? (
        <Badge
          variant="default"
          className="pointer-events-none absolute bottom-3 left-1/2 z-[400] -translate-x-1/2 gap-1.5 px-3 py-1.5 text-xs shadow-md"
        >
          <MapPinIcon className="size-3.5" aria-hidden="true" />
          Chạm vào vị trí của bạn trên bản đồ
        </Badge>
      ) : null}
    </div>
  )
}
