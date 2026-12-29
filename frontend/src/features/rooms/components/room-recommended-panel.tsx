import { useMemo, useState } from "react"
import { useDebounce } from "@uidotdev/usehooks"
import { DicesIcon, MapPinIcon, PlusIcon, SearchIcon } from "lucide-react"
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
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { useDiscoverPlaces } from "@/features/places/hooks/use-discover-places"
import { CATEGORY_META } from "@/features/places/lib/category-meta"
import type { RoomGroupInsight, RoomRecommendedItem } from "../hooks/use-room-recommendations"
import type { Room } from "../types/room"
import { RoomGroupInsightCard } from "./room-group-insight"
import { RoomRecommendedItemCard } from "./room-recommended-item"
import { RoomWinnerCard } from "./room-winner-card"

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

  const meMember = useMemo(() => room.members.find((m) => m.isMe), [room.members])
  const isOwner = Boolean(meMember?.isOwner)
  const existingIds = useMemo(() => new Set(items.map((item) => item.place.id)), [items])
  const searchResults = useMemo(
    () =>
      (searchQuery.data?.pages.flatMap((page) => page.items) ?? [])
        .filter((p) => !existingIds.has(p.id))
        .slice(0, 5),
    [searchQuery.data, existingIds],
  )

  const winnerItem = room.winnerPlaceId
    ? items.find((item) => item.place.id === room.winnerPlaceId)
    : undefined
  const winnerCandidate = useMemo(
    () =>
      room.winnerPlaceId
        ? room.candidates.find((c) => c.placeId === room.winnerPlaceId)
        : undefined,
    [room.winnerPlaceId, room.candidates],
  )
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

  const filteredItems = useMemo(() => {
    if (viewMode === "all") return items
    if (viewMode === "mine") {
      if (!meMember) return items
      return items.filter((item) => {
        const mine = item.satisfactionByMember.find((m) => m.memberId === meMember.id)
        return mine ? mine.matchesCriteria : true
      })
    }
    if (viewMode === "everyone") {
      return items.filter(
        (item) =>
          item.satisfactionByMember.length > 0 &&
          item.satisfactionByMember.every((m) => m.matchesCriteria),
      )
    }
    return items.filter((item) => item.satisfactionByMember.some((m) => m.matchesCriteria))
  }, [items, viewMode, meMember])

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
        <RoomWinnerCard
          winnerPlace={winnerPlace}
          isMember={isMember}
          pending={pending}
          onReopen={() => setConfirmReopen(true)}
        />
      ) : null}

      {groupInsight ? <RoomGroupInsightCard groupInsight={groupInsight} /> : null}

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
          {filteredItems.map((item, idx) => (
            <RoomRecommendedItemCard
              key={item.place.id}
              item={item}
              index={idx}
              isSelected={selectedPlaceId === item.place.id}
              isWinner={room.winnerPlaceId === item.place.id}
              isMember={isMember}
              pending={pending}
              onSelectPlace={onSelectPlace}
              onVote={(placeId) => void handleVote(placeId)}
              onPickWinner={(placeId, placeName) => void handlePickWinner(placeId, placeName)}
            />
          ))}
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
