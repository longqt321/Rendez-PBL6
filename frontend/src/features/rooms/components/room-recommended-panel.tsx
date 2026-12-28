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

type SwipeVoteInput = { mode: "swipe_match"; candidateId: string; decision: "like" | "pass" }
type RankedVoteInput = {
  mode: "ranked_choice"
  rankings: { candidateId: string; rank: 1 | 2 | 3 }[]
}
type RoomVoteInput = SwipeVoteInput | RankedVoteInput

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
  readonly onStartVoting?: (mode: "swipe_match" | "ranked_choice") => Promise<unknown>
  readonly onCastVote?: (input: RoomVoteInput) => Promise<unknown>
  readonly onFinalizeVoting?: () => Promise<unknown>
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
  onStartVoting,
  onCastVote,
  onFinalizeVoting,
}: RoomRecommendedPanelProps) {
  const [searchDraft, setSearchDraft] = useState("")
  const [voteModeChoice, setVoteModeChoice] = useState<"swipe_match" | "ranked_choice">(
    "ranked_choice",
  )
  const [rankPicks, setRankPicks] = useState<[string, string, string]>(["", "", ""])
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

  async function handleRandomPick() {
    if (items.length === 0) return
    const topPool = items.slice(0, Math.min(5, items.length))
    const picked = topPool[Math.floor(Math.random() * topPool.length)]
    if (!picked) return
    await handlePickWinner(picked.place.id, picked.place.name)
  }

  async function handleStartVoting() {
    if (!onStartVoting) return
    try {
      await onStartVoting(voteModeChoice)
      toast.success(
        voteModeChoice === "ranked_choice"
          ? "Đã mở pha bỏ phiếu — mỗi thành viên chọn tối đa 3 quán yêu thích theo thứ tự"
          : "Đã mở pha bỏ phiếu — mỗi thành viên thích hoặc bỏ qua từng quán",
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không bắt đầu được bỏ phiếu")
    }
  }

  async function handleCastSwipe(candidateId: string, decision: "like" | "pass") {
    if (!onCastVote) return
    try {
      await onCastVote({ mode: "swipe_match", candidateId, decision })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không gửi được bình chọn")
    }
  }

  async function handleSubmitRanking() {
    if (!onCastVote) return
    const rankings = rankPicks
      .map((candidateId, index) => ({ candidateId, rank: (index + 1) as 1 | 2 | 3 }))
      .filter(
        (item): item is { candidateId: string; rank: 1 | 2 | 3 } => item.candidateId.length > 0,
      )
    if (rankings.length === 0) {
      toast.error("Chọn ít nhất một quán để xếp hạng")
      return
    }
    try {
      await onCastVote({ mode: "ranked_choice", rankings })
      toast.success("Đã gửi thứ hạng của bạn")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không gửi được thứ hạng")
    }
  }

  async function handleFinalizeVoting() {
    if (!onFinalizeVoting) return
    try {
      await onFinalizeVoting()
      toast.success("Đã chốt kết quả bỏ phiếu")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không chốt được kết quả")
    }
  }

  const candidateIdByPlace = new Map(room.candidates.map((c) => [c.placeId, c.id]))
  const voteSummaryByCandidate = new Map(room.voteSummaries.map((v) => [v.candidateId, v]))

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
            {isOwner ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={pending}
                onClick={() => void handleReopen()}
                className="gap-1"
              >
                <RotateCcwIcon className="size-3" aria-hidden="true" />
                Chọn lại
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

      {room.phase === "filtering" && isOwner && onStartVoting && !winnerPlace ? (
        <section
          aria-label="Bắt đầu bỏ phiếu"
          className="rounded-control border border-primary/30 bg-primary/5 p-3"
        >
          <p className="text-xs font-semibold text-foreground">Chuyển sang bỏ phiếu nhóm</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Chọn cách cả nhóm bỏ phiếu — chỉ chủ phòng bắt đầu và chốt được.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="xs"
              variant={voteModeChoice === "ranked_choice" ? "default" : "outline"}
              onClick={() => setVoteModeChoice("ranked_choice")}
            >
              Xếp hạng 1–3
            </Button>
            <Button
              type="button"
              size="xs"
              variant={voteModeChoice === "swipe_match" ? "default" : "outline"}
              onClick={() => setVoteModeChoice("swipe_match")}
            >
              Thích / Bỏ qua
            </Button>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              disabled={pending || room.candidates.length < 2}
              onClick={() => void handleStartVoting()}
            >
              Bắt đầu bỏ phiếu
            </Button>
          </div>
          {room.candidates.length < 2 ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Cần ít nhất 2 quán ứng viên để bắt đầu bỏ phiếu.
            </p>
          ) : null}
        </section>
      ) : null}

      {room.phase === "voting" ? (
        <section
          aria-label="Đang bỏ phiếu"
          className="rounded-control border border-star/40 bg-star/10 p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              Đang bỏ phiếu ·{" "}
              {room.votingMode === "ranked_choice" ? "Xếp hạng 1–3" : "Thích / Bỏ qua"} ·{" "}
              {room.votingProgress.votedMemberIds.length}/{room.votingProgress.totalActiveMembers}{" "}
              thành viên đã bỏ phiếu
            </p>
            {isOwner && onFinalizeVoting ? (
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={pending}
                onClick={() => void handleFinalizeVoting()}
              >
                <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                Chốt kết quả bỏ phiếu
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Chờ chủ phòng chốt kết quả</span>
            )}
          </div>

          {isMember && room.votingMode === "ranked_choice" ? (
            <div className="mt-2 space-y-2">
              {[0, 1, 2].map((slot) => (
                <label key={slot} className="flex items-center gap-2 text-xs">
                  <span className="w-14 shrink-0 text-muted-foreground">Hạng {slot + 1}</span>
                  <select
                    value={rankPicks[slot] ?? ""}
                    onChange={(event) => {
                      const value = event.target.value
                      setRankPicks((prev) => {
                        const next: [string, string, string] = [...prev] as [string, string, string]
                        next[slot] = value
                        return next
                      })
                    }}
                    className="h-8 min-w-0 flex-1 rounded-control border border-input bg-background px-2 text-xs"
                  >
                    <option value="">— Không chọn —</option>
                    {room.candidates.map((candidate) => (
                      <option
                        key={candidate.id}
                        value={candidate.id}
                        disabled={rankPicks.some(
                          (picked, idx) => idx !== slot && picked === candidate.id,
                        )}
                      >
                        {candidate.place.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <Button
                type="button"
                size="xs"
                disabled={pending}
                onClick={() => void handleSubmitRanking()}
              >
                Gửi thứ hạng
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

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
            onClick={() => void handleRandomPick()}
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
          {items.map((item, idx) => {
            const isSelected = selectedPlaceId === item.place.id
            const isWinner = room.winnerPlaceId === item.place.id
            return (
              <li key={item.place.id}>
                <Card
                  onClick={() => onSelectPlace(item.place.id)}
                  className={cn(
                    "cursor-pointer gap-2 p-3 transition-colors hover:border-primary/40",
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
                      {room.phase === "voting" &&
                      room.votingMode === "swipe_match" &&
                      isMember &&
                      onCastVote &&
                      candidateIdByPlace.get(item.place.id) ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant={
                              voteSummaryByCandidate.get(candidateIdByPlace.get(item.place.id)!)
                                ?.myDecision === "like"
                                ? "default"
                                : "outline"
                            }
                            disabled={pending}
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleCastSwipe(candidateIdByPlace.get(item.place.id)!, "like")
                            }}
                          >
                            Thích
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant={
                              voteSummaryByCandidate.get(candidateIdByPlace.get(item.place.id)!)
                                ?.myDecision === "pass"
                                ? "default"
                                : "outline"
                            }
                            disabled={pending}
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleCastSwipe(candidateIdByPlace.get(item.place.id)!, "pass")
                            }}
                          >
                            Bỏ qua
                          </Button>
                        </div>
                      ) : (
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
                          aria-label={`Bình chọn ${item.place.name}`}
                        >
                          <HeartIcon
                            className={cn("size-3.5", item.votedByMe && "fill-current")}
                            aria-hidden="true"
                          />
                          {item.voteCount}
                        </Button>
                      )}

                      {isOwner && !isWinner ? (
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
    </div>
  )
}
