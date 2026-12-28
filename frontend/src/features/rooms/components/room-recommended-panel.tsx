import { useState } from "react"
import { useDebounce } from "@uidotdev/usehooks"
import {
  CheckCircle2Icon,
  CrownIcon,
  DicesIcon,
  HeartIcon,
  MapPinIcon,
  NavigationIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
} from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { useDiscoverPlaces } from "@/features/places/hooks/use-discover-places"
import { CATEGORY_META } from "@/features/places/lib/category-meta"
import { formatDistance } from "@/lib/format"
import { cn } from "@/lib/utils"
import type {
  RoomGroupInsight,
  RoomGroupStrategy,
  RoomRecommendedItem,
} from "../hooks/use-room-recommendations"
import type { Room } from "../types/room"

const GROUP_STRATEGY_LABELS: Record<RoomGroupStrategy, string> = {
  aligned: "Cả nhóm đồng gu",
  balanced: "Cân bằng gu",
  conflict: "Gu khá lệch",
}

function formatSatisfactionPercent(score: number): number {
  return Math.round(Math.max(0, Math.min(1, score)) * 100)
}

interface RoomRecommendedPanelProps {
  readonly room: Room
  readonly items: readonly RoomRecommendedItem[]
  readonly groupInsight?: RoomGroupInsight | null
  readonly isLoading: boolean
  readonly selectedPlaceId: string | null
  readonly isMember: boolean
  readonly pending: boolean
  readonly onSelectPlace: (placeId: string) => void
  readonly onAddCandidate: (placeId: string) => Promise<unknown>
  readonly onQuickVote: (placeId: string) => Promise<unknown>
  readonly onQuickPick: (options: { placeId?: string; reopen?: boolean }) => Promise<unknown>
}

export function RoomRecommendedPanel({
  room,
  items,
  groupInsight,
  isLoading,
  selectedPlaceId,
  isMember,
  pending,
  onSelectPlace,
  onAddCandidate,
  onQuickVote,
  onQuickPick,
}: RoomRecommendedPanelProps) {
  const [searchDraft, setSearchDraft] = useState("")
  const [viewMode, setViewMode] = useState<"all" | "mine" | "everyone" | "any">("all")
  const [confirmPick, setConfirmPick] = useState<{ placeId: string; placeName: string } | null>(
    null,
  )
  const [confirmReopen, setConfirmReopen] = useState(false)
  const debouncedSearch = useDebounce(searchDraft.trim(), 250)

  const searchQuery = useDiscoverPlaces(
    { category: "all", district: "all", query: debouncedSearch, sort: "rating" },
    { enabled: debouncedSearch.length >= 2 },
  )

  const meMember = room.members.find((m) => m.isMe)
  const isOwner = Boolean(meMember?.isOwner)
  const existingIds = new Set(items.map((item) => item.place.id))
  const searchResults = (searchQuery.data?.pages.flatMap((page) => page.items) ?? [])
    .filter((p) => !existingIds.has(p.id))
    .slice(0, 5)

  const winnerItem = room.winnerPlaceId
    ? items.find((item) => item.place.id === room.winnerPlaceId)
    : undefined
  const winnerCandidate = room.winnerPlaceId
    ? room.candidates.find((c) => c.placeId === room.winnerPlaceId)
    : undefined
  const winnerPlace = winnerItem?.place ?? winnerCandidate?.place

  async function handlePinPlace(placeId: string, placeName: string) {
    try {
      await onAddCandidate(placeId)
      setSearchDraft("")
      onSelectPlace(placeId)
      toast.success(`Đã ghim “${placeName}” vào danh sách`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không ghim được địa điểm này")
    }
  }

  async function handleVote(placeId: string) {
    try {
      await onQuickVote(placeId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không bình chọn được")
    }
  }

  async function handlePickWinner(placeId: string, placeName: string) {
    try {
      await onQuickPick({ placeId })
      toast.success(`Đã chốt kèo: ${placeName}!`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không chốt được địa điểm")
    }
  }

  function handleRandomPick() {
    if (items.length === 0) return
    const topPool = items.slice(0, Math.min(5, items.length))
    const picked = topPool[Math.floor(Math.random() * topPool.length)]
    if (!picked) return
    setConfirmPick({ placeId: picked.place.id, placeName: picked.place.name })
  }

  const filteredItems = items.filter((item) => {
    if (viewMode === "all") return true
    if (viewMode === "mine") {
      if (!meMember) return true
      const mine = item.satisfactionByMember.find((m) => m.memberId === meMember.id)
      return mine ? mine.matchesCriteria : true
    }
    if (viewMode === "everyone") {
      return (
        item.satisfactionByMember.length > 0 &&
        item.satisfactionByMember.every((m) => m.matchesCriteria)
      )
    }
    return item.satisfactionByMember.some((m) => m.matchesCriteria)
  })

  async function handleReopen() {
    try {
      await onQuickPick({ reopen: true })
      toast.success("Đã mở lại danh sách để chọn quán khác")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không mở lại được")
    }
  }

  return (
    <div className="space-y-3">
      {winnerPlace ? (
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
                onClick={() => setConfirmReopen(true)}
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
      ) : null}

      {groupInsight ? (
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
      ) : null}

      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Góc nhìn lọc nhóm"
      >
        {(
          [
            { id: "all", label: `Tất cả (${items.length})` },
            { id: "mine", label: "Hợp với tôi" },
            { id: "everyone", label: "Hợp mọi người" },
            { id: "any", label: "Khớp ít nhất 1 người" },
          ] as const
        ).map((option) => (
          <Button
            key={option.id}
            type="button"
            size="xs"
            variant={viewMode === option.id ? "default" : "outline"}
            aria-pressed={viewMode === option.id}
            onClick={() => setViewMode(option.id)}
            className="rounded-full"
          >
            {option.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          Tự động đề xuất ({items.length} quán phù hợp nhất)
        </span>
        {isOwner && !winnerPlace && items.length > 0 ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={pending}
            onClick={handleRandomPick}
            className="gap-1.5"
          >
            <DicesIcon className="size-3.5 text-primary" aria-hidden="true" />
            Quay chọn ngẫu nhiên
          </Button>
        ) : null}
      </div>

      {isMember ? (
        <div className="space-y-2">
          <InputGroup>
            <InputGroupAddon align="inline-start">
              <SearchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Ghim thêm quán cụ thể (gõ tên quán)..."
              aria-label="Tìm quán để ghim vào phòng"
            />
          </InputGroup>

          {debouncedSearch.length >= 2 && searchQuery.isFetching ? (
            <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
              <Spinner className="size-3.5" aria-label="Đang tìm quán" />
              <span>Đang tìm kiếm...</span>
            </div>
          ) : null}

          {debouncedSearch.length >= 2 && searchResults.length > 0 ? (
            <div className="divide-y divide-border/70 rounded-control border border-border bg-card">
              {searchResults.map((place) => (
                <Item key={place.id} size="sm" className="py-2">
                  <ItemContent>
                    <span className="text-sm font-medium">{place.name}</span>
                    <ItemDescription className="text-xs">
                      {CATEGORY_META[place.category]?.label ?? place.category}
                      {place.district ? ` · ${place.district}` : ""}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={pending}
                      onClick={() => void handlePinPlace(place.id, place.name)}
                    >
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      Ghim
                    </Button>
                  </ItemActions>
                </Item>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {isLoading && items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
          <Spinner aria-label="Đang tìm quán phù hợp cho nhóm" />
          <span>Đang tổng hợp quán phù hợp nhất...</span>
        </div>
      ) : items.length === 0 ? (
        <Empty className="border border-dashed border-border py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPinIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có quán phù hợp</EmptyTitle>
            <EmptyDescription>
              Thử nới bớt tiêu chí loại trừ hoặc ghim thêm quán bạn thích.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="space-y-2">
          {filteredItems.map((item, idx) => {
            const isSelected = selectedPlaceId === item.place.id
            const isWinner = room.winnerPlaceId === item.place.id
            return (
              <li key={item.place.id}>
                <Card
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  aria-label={`Chọn ${item.place.name}`}
                  onClick={() => onSelectPlace(item.place.id)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      onSelectPlace(item.place.id)
                    }
                  }}
                  className={cn(
                    "cursor-pointer gap-2 p-3 transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    isSelected && "border-primary bg-primary/5",
                    isWinner && "ring-2 ring-primary/40",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/15 px-1.5 text-xs font-bold text-primary">
                          #{idx + 1}
                        </span>
                        <Link
                          to={`/discover/${item.place.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate font-display text-sm font-bold text-foreground hover:text-primary"
                        >
                          {item.place.name}
                        </Link>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {CATEGORY_META[item.place.category]?.label ?? item.place.category}
                        {item.place.district ? ` · ${item.place.district}` : ""}
                        {item.maxDistanceKm !== null
                          ? ` · Xa nhất ${formatDistance(item.maxDistanceKm)}`
                          : ""}
                      </p>
                      <p
                        className="mt-1 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
                        aria-label={`Điểm phù hợp nhóm ${formatSatisfactionPercent(item.groupScore)}%`}
                      >
                        Phù hợp nhóm {formatSatisfactionPercent(item.groupScore)}%
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant={item.votedByMe ? "default" : "outline"}
                        disabled={!isMember || pending}
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleVote(item.place.id)
                        }}
                        className="gap-1 tabular-nums"
                        aria-label={`Muốn đi ${item.place.name}`}
                      >
                        <HeartIcon
                          className={cn("size-3.5", item.votedByMe && "fill-current")}
                          aria-hidden="true"
                        />
                        {item.voteCount}
                      </Button>

                      {isMember && !isWinner ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          disabled={pending}
                          onClick={(e) => {
                            e.stopPropagation()
                            void handlePickWinner(item.place.id, item.place.name)
                          }}
                          className="gap-1"
                        >
                          <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                          Chốt
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {item.reasons.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {item.reasons.map((reason) => (
                        <Badge
                          key={reason}
                          variant="secondary"
                          className="h-5 px-2 text-xs font-normal"
                        >
                          {reason}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {item.satisfactionByMember.length > 0 ? (
                    <div
                      className="flex flex-wrap gap-1"
                      aria-label={`Mức độ hài lòng của các thành viên cho ${item.place.name}`}
                    >
                      {item.satisfactionByMember.map((member) => {
                        const percent = formatSatisfactionPercent(member.score)
                        return (
                          <span
                            key={member.memberId}
                            title={
                              member.matchesCriteria
                                ? "Hợp tiêu chí của thành viên"
                                : "Chưa hợp tiêu chí của thành viên"
                            }
                            aria-label={`${member.displayName}: ${percent}%${member.matchesCriteria ? ", hợp tiêu chí" : ", chưa hợp tiêu chí"}`}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs tabular-nums",
                              member.matchesCriteria
                                ? "border-border bg-background text-foreground"
                                : "border-destructive/40 bg-destructive/5 text-destructive",
                              percent < 50 && member.matchesCriteria && "text-muted-foreground",
                            )}
                          >
                            <span className="max-w-24 truncate font-medium">
                              {member.displayName}
                            </span>
                            <span>{percent}%</span>
                          </span>
                        )
                      })}
                    </div>
                  ) : null}
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <AlertDialog
        open={confirmPick !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmPick(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Chốt kèo ngẫu nhiên?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmPick ? `Nhóm sẽ chốt địa điểm “${confirmPick.placeName}”.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={() => {
                if (!confirmPick) return
                const picked = confirmPick
                setConfirmPick(null)
                void handlePickWinner(picked.placeId, picked.placeName)
              }}
            >
              Chốt kèo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReopen} onOpenChange={setConfirmReopen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mở lại danh sách chọn quán?</AlertDialogTitle>
            <AlertDialogDescription>
              Địa điểm đã chốt sẽ được bỏ khỏi trạng thái chốt kèo để nhóm chọn lại.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={() => {
                setConfirmReopen(false)
                void handleReopen()
              }}
            >
              Mở lại
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
