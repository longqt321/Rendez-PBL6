import { useState } from "react"
import { useDebounce } from "@uidotdev/usehooks"
import { CrownIcon, MapPinIcon, NavigationIcon, PlusIcon, SearchIcon, VoteIcon } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"
import type { CastRoomVoteInput, RoomVotingMode } from "@rendez/schema"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { useDiscoverPlaces } from "@/features/places/hooks/use-discover-places"
import { CATEGORY_META } from "@/features/places/lib/category-meta"
import { cn } from "@/lib/utils"
import type { ScoredCandidate } from "../lib/room-scoring"
import type { Room } from "../types/room"
import { RoomCandidateCard } from "./room-candidate-card"

interface RoomCandidatesPanelProps {
  readonly room: Room
  readonly scoredCandidates: readonly ScoredCandidate[]
  readonly selectedPlaceId: string | null
  readonly isMember: boolean
  readonly pending: boolean
  readonly onSelectPlace: (placeId: string) => void
  readonly onAddCandidate: (placeId: string) => Promise<unknown>
  readonly onRemoveCandidate: (candidateId: string) => Promise<unknown>
  readonly onStartVoting?: (mode: RoomVotingMode) => Promise<unknown>
  readonly onCastVote?: (input: CastRoomVoteInput) => Promise<unknown>
  readonly onFinalizeVoting?: (winnerPlaceId?: string) => Promise<unknown>
}

export function RoomCandidatesPanel({
  room,
  scoredCandidates,
  selectedPlaceId,
  isMember,
  pending,
  onSelectPlace,
  onAddCandidate,
  onRemoveCandidate,
  onStartVoting,
  onCastVote,
  onFinalizeVoting,
}: RoomCandidatesPanelProps) {
  const [searchDraft, setSearchDraft] = useState("")
  const debouncedSearch = useDebounce(searchDraft.trim(), 250)

  const searchQuery = useDiscoverPlaces(
    {
      category: "all",
      district: "all",
      query: debouncedSearch,
      sort: "rating",
    },
    { enabled: debouncedSearch.length >= 2 },
  )

  const existingPlaceIds = new Set(room.candidates.map((c) => c.placeId))
  const memberMap = new Map(room.members.map((m) => [m.id, m]))
  const voteByCandidateId = new Map(room.voteSummaries.map((v) => [v.candidateId, v]))
  const meMember = room.members.find((m) => m.isMe)
  const isOwner = Boolean(meMember?.isOwner)

  const winnerCandidate = room.winnerPlaceId
    ? room.candidates.find((c) => c.placeId === room.winnerPlaceId)
    : undefined

  const searchResults = (searchQuery.data?.pages.flatMap((page) => page.items) ?? [])
    .filter((place) => !existingPlaceIds.has(place.id))
    .slice(0, 5)

  async function handlePropose(placeId: string, placeName: string) {
    try {
      await onAddCandidate(placeId)
      setSearchDraft("")
      onSelectPlace(placeId)
      toast.success(`Đã đề xuất “${placeName}” vào phòng`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không đề xuất được địa điểm này")
    }
  }

  async function handleRemove(candidateId: string, placeName: string) {
    try {
      await onRemoveCandidate(candidateId)
      toast.success(`Đã gỡ “${placeName}” khỏi danh sách đề xuất`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không gỡ được địa điểm này")
    }
  }

  async function handleStartVoting(mode: RoomVotingMode) {
    if (!onStartVoting) return
    try {
      await onStartVoting(mode)
      toast.success(
        mode === "random_wheel"
          ? "Đã chọn ngẫu nhiên điểm hẹn cho nhóm!"
          : "Đã mở phiên bình chọn cho cả nhóm",
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không bắt đầu được bình chọn")
    }
  }

  async function handleSwipeVote(candidateId: string, decision: "like" | "pass") {
    if (!onCastVote) return
    try {
      await onCastVote({ mode: "swipe_match", candidateId, decision })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không ghi nhận được phiếu bầu")
    }
  }

  async function handleFinalize(winnerPlaceId?: string) {
    if (!onFinalizeVoting) return
    try {
      await onFinalizeVoting(winnerPlaceId)
      toast.success("Đã chốt địa điểm hẹn cho cả nhóm!")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không chốt được địa điểm")
    }
  }

  const canPropose =
    isMember && (room.phase === "filtering" || (room.phase === "locked" && isOwner))

  return (
    <div className="space-y-4">
      {/* Banner đã chốt điểm hẹn */}
      {room.phase === "locked" && winnerCandidate ? (
        <Card className="border-primary/40 bg-primary/10 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <CrownIcon className="size-3.5" aria-hidden="true" />
                Đã chốt điểm hẹn
              </div>
              <p className="mt-1 truncate font-display text-base font-bold">
                {winnerCandidate.place.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {winnerCandidate.place.address}
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {winnerCandidate.place.lat != null && winnerCandidate.place.lng != null ? (
              <Button
                size="xs"
                nativeButton={false}
                render={
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${winnerCandidate.place.lat},${winnerCandidate.place.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Mở chỉ đường Google Maps"
                  />
                }
              >
                <NavigationIcon className="size-3.5" aria-hidden="true" />
                Mở chỉ đường Google Maps
              </Button>
            ) : null}
            <Button
              size="xs"
              variant="outline"
              nativeButton={false}
              render={<Link to={`/discover/${winnerCandidate.place.id}`} />}
            >
              Xem chi tiết quán
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Stepper 3 bước rõ ràng cho Phòng nhóm (Hero Feature) */}
      <ol
        aria-label="Tiến trình chọn quán nhóm"
        className="grid grid-cols-3 gap-1.5 rounded-surface border border-border/70 bg-muted/40 p-2 text-xs"
      >
        {[
          {
            step: 1,
            label: "1. Đề xuất & Tiêu chí",
            active: room.phase === "filtering",
            done: room.phase !== "filtering",
          },
          {
            step: 2,
            label: "2. Bình chọn / Quay",
            active: room.phase === "voting",
            done: room.phase === "locked",
          },
          { step: 3, label: "3. Chốt & Chỉ đường", active: room.phase === "locked", done: false },
        ].map((s) => (
          <li
            key={s.step}
            className={cn(
              "rounded-control px-2 py-1.5 text-center font-medium transition-colors",
              s.active
                ? "bg-primary text-primary-foreground shadow-xs"
                : s.done
                  ? "bg-open/15 text-foreground"
                  : "text-muted-foreground",
            )}
          >
            {s.label}
          </li>
        ))}
      </ol>

      {/* Thanh điều khiển Bình chọn / Vòng quay may mắn (bật đủ 3 chế độ backend hỗ trợ) */}
      {isMember && room.candidates.length >= 1 && room.phase === "filtering" && isOwner ? (
        <Item variant="muted" size="sm" className="flex-wrap gap-2">
          <ItemContent>
            <ItemDescription className="text-xs">
              Chủ phòng chọn cách chốt quán cho nhóm ({room.candidates.length} ứng viên):
            </ItemDescription>
          </ItemContent>
          <ItemActions className="flex flex-wrap gap-1.5">
            {room.candidates.length >= 2 ? (
              <>
                <Button
                  type="button"
                  size="xs"
                  disabled={pending}
                  onClick={() => void handleStartVoting("swipe_match")}
                >
                  <VoteIcon className="size-3.5" aria-hidden="true" />
                  Vuốt &amp; Khớp
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={pending}
                  onClick={() => void handleStartVoting("ranked_choice")}
                >
                  Xếp hạng IRV
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              size="xs"
              variant="secondary"
              disabled={pending}
              onClick={() => void handleStartVoting("random_wheel")}
            >
              Vòng quay may mắn
            </Button>
          </ItemActions>
        </Item>
      ) : null}

      {room.phase === "voting" ? (
        <Item variant="outline" size="sm" className="border-primary/30 bg-primary/5">
          <ItemContent>
            <ItemDescription className="text-xs font-medium text-foreground">
              Đang bình chọn ({room.votingProgress.votedMemberIds.length}/
              {room.votingProgress.totalActiveMembers} người đã bầu)
            </ItemDescription>
          </ItemContent>
          {isOwner ? (
            <ItemActions>
              <Button
                type="button"
                size="xs"
                disabled={pending}
                onClick={() => void handleFinalize()}
              >
                <CrownIcon className="size-3.5" aria-hidden="true" />
                Chốt theo số phiếu
              </Button>
            </ItemActions>
          ) : null}
        </Item>
      ) : null}

      <div className="space-y-2">
        <InputGroup className="bg-card">
          <InputGroupAddon>
            <SearchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder={
              room.phase === "voting"
                ? "Đang bình chọn, tạm khoá thêm quán mới"
                : "Tìm tên quán để đề xuất cho nhóm..."
            }
            disabled={!canPropose}
            aria-label="Tìm quán để đề xuất"
          />
          {searchQuery.isPending && debouncedSearch.length >= 2 ? (
            <InputGroupAddon align="inline-end">
              <Spinner className="size-3.5" aria-label="Đang tìm quán" />
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        {debouncedSearch.length >= 2 ? (
          <Card className="divide-y divide-border p-1.5">
            {searchResults.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Không tìm thấy quán mới phù hợp với “{debouncedSearch}”.
              </p>
            ) : (
              searchResults.map((place) => (
                <div
                  key={place.id}
                  className="flex items-center justify-between gap-2 rounded-control px-2.5 py-2 hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{place.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {CATEGORY_META[place.category].label} · {place.district ?? place.address}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    disabled={pending || !canPropose}
                    onClick={() => void handlePropose(place.id, place.name)}
                  >
                    <PlusIcon className="size-3.5" aria-hidden="true" />
                    Đề xuất
                  </Button>
                </div>
              ))
            )}
          </Card>
        ) : null}
      </div>

      {scoredCandidates.length === 0 ? (
        <Empty className="border border-dashed border-border py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPinIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có địa điểm nào được đề xuất</EmptyTitle>
            <EmptyDescription>
              Mỗi thành viên hãy tìm và đề xuất địa điểm mình muốn đi để hệ thống tính khoảng cách
              và đối chiếu tiêu chí cả nhóm.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-3">
          {scoredCandidates.map((item, idx) => {
            const place = item.candidate.place
            const proposer = memberMap.get(item.candidate.addedByMemberId)
            const canRemove =
              isMember &&
              room.phase === "filtering" &&
              (item.candidate.addedByMemberId === meMember?.id || isOwner)

            return (
              <RoomCandidateCard
                key={item.candidate.id}
                rank={idx + 1}
                item={item}
                proposerName={proposer?.displayName}
                roomPhase={room.phase}
                isMember={isMember}
                isOwner={isOwner}
                canRemove={canRemove}
                isSelected={selectedPlaceId === place.id}
                isWinner={room.winnerPlaceId === place.id}
                pending={pending}
                vote={voteByCandidateId.get(item.candidate.id)}
                onSelectPlace={onSelectPlace}
                onRemove={(candidateId, placeName) => void handleRemove(candidateId, placeName)}
                onSwipeVote={(candidateId, decision) => void handleSwipeVote(candidateId, decision)}
                onFinalize={(winnerPlaceId) => void handleFinalize(winnerPlaceId)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
