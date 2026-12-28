import { useEffect, useMemo, useRef, useState } from "react"
import { parseAsString, useQueryState } from "nuqs"
import { Link, useNavigate, useParams } from "react-router"
import { useCopyToClipboard } from "@uidotdev/usehooks"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  LocateFixedIcon,
  MapIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  PageContainer,
  SplitLayout,
  SplitMain,
  StickyAside,
  SurfaceCard,
} from "@/components/layout/page-primitives"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia } from "@/components/ui/item"
import { useLandmarks } from "@/features/location/hooks/use-location-data"
import { useMe } from "@/features/profile/hooks/use-me"
import { MAX_MEMBER_NAME_LENGTH } from "@/lib/constants"
import { useIsDesktop } from "@/hooks/use-breakpoint"
import { useUserLocation } from "@/hooks/use-user-location"
import { RoomGroupMap } from "../components/room-group-map"
import { RoomHeader } from "../components/room-header"
import { RoomPreferencesPanel } from "../components/room-preferences-panel"
import { RoomRecommendedPanel } from "../components/room-recommended-panel"
import { useRoomRecommendations } from "../hooks/use-room-recommendations"
import { useRoomVoting } from "../hooks/use-room-voting"
import { useActiveRoom, useRooms, type RoomStatus } from "../hooks/use-rooms"
import type { ParsedRoomProposalInput } from "../lib/room"
import { scoreAndRankRoomCandidates } from "../lib/room-scoring"

export function RoomPage() {
  const { code = "" } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const { data: me } = useMe()
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null)
  const [mobileMapOpen, setMobileMapOpen] = useState(false)
  const [desktopMapOpen, setDesktopMapOpen] = useState(true)
  const [prefsExpanded, setPrefsExpanded] = useState(true)
  const [copiedCode, setCopiedCode] = useState(false)
  const [joinParam] = useQueryState("join", parseAsString)
  const joinRequested = joinParam === "1"
  const [joinModalName, setJoinModalName] = useState("")
  const [joinModalDismissed, setJoinModalDismissed] = useState(false)
  const [joinModalError, setJoinModalError] = useState<string | null>(null)
  const [, copyToClipboard] = useCopyToClipboard()
  const copyTimerRef = useRef<number | null>(null)

  const { data: landmarks = [] } = useLandmarks()

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const {
    getRoom,
    getRoomStatus,
    storeRoom,
    retryRoom,
    activeCode,
    joinRoom,
    setActiveCode,
    addMyProposals,
    deleteProposal,
    updateMyLocation,
    leaveRoom,
  } = useRooms()
  const room = getRoom(code)
  const status: RoomStatus = room ? "ready" : getRoomStatus(code)
  const voting = useRoomVoting(code, storeRoom)
  const activeRoomQuery = useActiveRoom()
  const serverActiveCode = activeRoomQuery.data?.code ?? null

  useEffect(() => {
    if (!serverActiveCode) return
    if (serverActiveCode === code) {
      if (activeCode !== serverActiveCode) setActiveCode(serverActiveCode)
      return
    }
    if (!status.startsWith("loading")) {
      toast.info(`Bạn đang ở phòng ${serverActiveCode}, mỗi người chỉ ở một phòng.`)
      void navigate(`/rooms/${serverActiveCode}`, { replace: true })
    }
  }, [serverActiveCode, code, status, activeCode, setActiveCode, navigate])
  const roomSyncKey = room
    ? `${room.phase}:${room.winnerPlaceId ?? ""}:${room.proposals.length}:${room.candidates.length}:${room.members.map((m) => `${m.id}:${m.lat ?? ""},${m.lng ?? ""}`).join(";")}:${room.voteSummaries.map((v) => `${v.candidateId}:${v.likeCount}`).join(";")}`
    : undefined
  const recQuery = useRoomRecommendations(code, roomSyncKey)
  const recommendedItems = recQuery.data?.items ?? []
  const meetingPoint = recQuery.data?.meetingPoint ?? null

  const { coordinates, locationSource, isLocating, requestLocation, locationGate } =
    useUserLocation()
  const pendingDeviceLocationRef = useRef(false)

  useEffect(() => {
    if (!pendingDeviceLocationRef.current || !coordinates || !room) return
    pendingDeviceLocationRef.current = false
    void updateMyLocation(room.code, {
      lat: coordinates.lat,
      lng: coordinates.lng,
      locationLabel: locationSource?.label ?? "Vị trí hiện tại",
    })
      .then(() => toast.success("Đã cập nhật vị trí của bạn trên bản đồ nhóm"))
      .catch(() => toast.error("Không cập nhật được vị trí"))
  }, [coordinates, locationSource, room, updateMyLocation])

  const scoredCandidates = useMemo(() => (room ? scoreAndRankRoomCandidates(room) : []), [room])

  async function handleJoin(rawName: string) {
    const name = rawName.trim()
    if (!name) return
    try {
      const result = await joinRoom(code, name)
      if (result === "duplicate") {
        toast.error("Tên này đã có người dùng trong phòng, vui lòng chọn tên khác")
        return
      }
      if (result === "not-found") {
        toast.error("Không tìm thấy phòng này")
        return
      }
      if (result === "already") {
        toast.success("Bạn đã ở trong phòng này")
        return
      }
      toast.success("Đã vào phòng nhóm")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không vào được phòng")
    }
  }

  function handleCopyCode(roomCode: string) {
    try {
      void copyToClipboard(roomCode)
      setCopiedCode(true)
      toast.success(`Đã sao chép mã phòng ${roomCode}`)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      toast.error("Không sao chép được mã phòng")
    }
  }

  if (status === "loading") {
    return (
      <PageContainer size="wide">
        <h1 className="sr-only">Đang tải phòng nhóm</h1>
        <output className="mt-8 block text-sm text-muted-foreground">Đang tải phòng…</output>
      </PageContainer>
    )
  }

  if (status === "error") {
    return (
      <PageContainer size="narrow">
        <h1 className="sr-only">Không tải được phòng nhóm</h1>
        <Empty className="mt-8">
          <EmptyHeader>
            <EmptyTitle>Không tải được phòng</EmptyTitle>
            <EmptyDescription>
              Kết nối tới máy chủ đang gián đoạn. Kiểm tra mạng rồi thử lại.
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" onClick={() => retryRoom(code)}>
            Thử lại
          </Button>
        </Empty>
      </PageContainer>
    )
  }

  if (!room) {
    return (
      <PageContainer size="narrow">
        <h1 className="sr-only">Không tìm thấy phòng nhóm</h1>
        <Empty className="mt-8">
          <EmptyHeader>
            <EmptyTitle>Không tìm thấy phòng</EmptyTitle>
            <EmptyDescription>
              Mã phòng không đúng, hoặc phòng đã bị xoá. Hỏi lại bạn bè để nhận mã phòng mới.
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" render={<Link to="/discover" />}>
            Về trang khám phá
          </Button>
        </Empty>
      </PageContainer>
    )
  }

  const isMember = activeCode === room.code || room.members.some((m) => m.isMe)
  const meMember = room.members.find((m) => m.isMe)
  const activeProposalsCount = room.proposals.filter((p) => p.status !== "dismissed").length
  const locatedMembersCount = room.members.filter((m) => m.lat != null && m.lng != null).length

  async function handleAddProposals(items: ParsedRoomProposalInput[]) {
    if (!room) return
    try {
      await addMyProposals(room.code, items, { autoApply: false })
      toast.success("Đã thêm tiêu chí của bạn")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thêm được tiêu chí")
    }
  }

  async function handleDeleteProposal(proposalId: string) {
    if (!room) return
    try {
      await deleteProposal(room.code, proposalId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không xóa được tiêu chí")
    }
  }

  async function handleSetPresetLocation(input: { lat: number; lng: number; label: string }) {
    if (!room) return
    try {
      await updateMyLocation(room.code, {
        lat: input.lat,
        lng: input.lng,
        locationLabel: input.label,
      })
      toast.success(`Đã đặt vị trí của bạn: ${input.label}`)
    } catch {
      toast.error("Không cập nhật được vị trí")
    }
  }

  async function handlePickMyLocation(coords: { lat: number; lng: number }) {
    await handleSetPresetLocation({
      lat: coords.lat,
      lng: coords.lng,
      label: "Vị trí đã ghim trên bản đồ",
    })
  }

  function handleUseDeviceLocation() {
    if (!room) return
    if (coordinates) {
      void handleSetPresetLocation({
        lat: coordinates.lat,
        lng: coordinates.lng,
        label: locationSource?.label ?? "Vị trí hiện tại",
      })
      return
    }
    pendingDeviceLocationRef.current = true
    requestLocation()
  }

  const locationQuickBar = isMember ? (
    <Item variant="muted" size="sm" className="mb-3 flex-wrap">
      <ItemMedia variant="icon">
        <MapPinIcon className="text-primary" aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemDescription className="truncate text-xs">
          {meMember?.lat != null ? (
            <>
              Vị trí của bạn:{" "}
              <strong className="text-foreground">
                {meMember.locationLabel ?? "Đã chia sẻ toạ độ"}
              </strong>
            </>
          ) : (
            "Đặt vị trí để tính khoảng cách công bằng cho nhóm"
          )}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="flex-wrap">
        <Button
          type="button"
          size="xs"
          variant="secondary"
          disabled={isLocating}
          onClick={handleUseDeviceLocation}
        >
          <LocateFixedIcon className="size-3.5" aria-hidden="true" />
          GPS hiện tại
        </Button>

        {landmarks.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" size="xs" variant="outline">
                  Chọn địa danh
                  <ChevronDownIcon className="size-3" aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="max-h-72 w-56 overflow-y-auto">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Địa danh Đà Nẵng</DropdownMenuLabel>
                {landmarks.slice(0, 12).map((lm) => (
                  <DropdownMenuItem
                    key={lm.id}
                    onClick={() =>
                      void handleSetPresetLocation({ lat: lm.lat, lng: lm.lng, label: lm.name })
                    }
                  >
                    {lm.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </ItemActions>
    </Item>
  ) : null

  const joinModalOpen = joinRequested && !isMember && !joinModalDismissed

  async function handleJoinModalSubmit() {
    const name = joinModalName.trim()
    if (!name) {
      setJoinModalError("Nhập tên hiển thị của bạn")
      return
    }
    try {
      const result = await joinRoom(code, name)
      if (result === "duplicate") {
        setJoinModalError("Tên này đã có người dùng trong phòng, chọn tên khác")
        return
      }
      if (result === "not-found") {
        setJoinModalError("Không tìm thấy phòng này")
        return
      }
      setJoinModalDismissed(true)
      toast.success("Đã vào phòng nhóm")
    } catch (error) {
      setJoinModalError(error instanceof Error ? error.message : "Không vào được phòng")
    }
  }

  const missingLocationMembers = room.members.filter((m) => m.lat == null || m.lng == null)

  const mainPanel = (
    <div className="space-y-4">
      {!isMember ? (
        <Alert className="border-dashed border-primary/40 bg-primary/5 py-2">
          <AlertDescription className="text-xs text-foreground">
            Nhập tên ở góc trên để tham gia phòng, chọn tiêu chí, chia sẻ vị trí và bình chọn ngay.
          </AlertDescription>
        </Alert>
      ) : null}

      <p className="text-xs text-muted-foreground" aria-label="Tóm tắt phòng nhóm">
        {recommendedItems.length} gợi ý · {room.members.length} thành viên
        {recQuery.data?.groupInsight
          ? ` · đồng thuận ${recQuery.data.groupInsight.consensus}%`
          : ""}
      </p>

      <RoomRecommendedPanel
        room={room}
        items={recommendedItems}
        groupInsight={recQuery.data?.groupInsight ?? null}
        isLoading={recQuery.isPending}
        selectedPlaceId={selectedPlaceId}
        isMember={isMember}
        pending={voting.pending}
        onSelectPlace={setSelectedPlaceId}
        onAddCandidate={voting.addCandidate}
        onQuickVote={voting.quickVote}
        onQuickPick={voting.quickPick}
      />

      <div className="rounded-surface border border-border/70 bg-muted/20 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <SlidersHorizontalIcon className="size-3.5 text-primary" aria-hidden="true" />
            Tiêu chí từng thành viên ({activeProposalsCount})
          </span>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => setPrefsExpanded((prev) => !prev)}
          >
            {prefsExpanded ? "Thu gọn" : "Mở rộng"}
          </Button>
        </div>
        {prefsExpanded ? (
          <div className="mt-3">
            <RoomPreferencesPanel
              room={room}
              isMember={isMember}
              onAddProposals={handleAddProposals}
              onDeleteProposal={handleDeleteProposal}
            />
          </div>
        ) : null}
      </div>
    </div>
  )

  return (
    <PageContainer size="wide" padded="compact">
      {locationGate}
      <Dialog
        open={joinModalOpen && !isMember}
        onOpenChange={(open) => {
          if (!open) setJoinModalDismissed(true)
          if (open) setJoinModalError(null)
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tham gia “{room.name}”</DialogTitle>
            <DialogDescription>
              Nhập tên hiển thị để bạn bè trong phòng nhận ra bạn.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              void handleJoinModalSubmit()
            }}
          >
            <Input
              value={joinModalName}
              onChange={(event) => setJoinModalName(event.target.value)}
              maxLength={MAX_MEMBER_NAME_LENGTH}
              placeholder="Tên của bạn"
              aria-label="Tên hiển thị của bạn"
              aria-invalid={Boolean(joinModalError)}
              aria-describedby={joinModalError ? "room-join-error" : undefined}
            />
            {joinModalError ? (
              <p id="room-join-error" role="alert" className="text-xs text-destructive">
                {joinModalError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setJoinModalDismissed(true)}
              >
                Để sau
              </Button>
              <Button type="submit" size="sm">
                Tham gia
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <RoomHeader
        room={room}
        isMember={isMember}
        defaultDisplayName={me?.name ?? ""}
        copiedCode={copiedCode}
        onCopyCode={handleCopyCode}
        onJoin={handleJoin}
        onLeave={() => {
          void leaveRoom(room.code)
            .then(() => toast.success("Đã rời phòng"))
            .catch((error: unknown) =>
              toast.error(error instanceof Error ? error.message : "Không rời được phòng"),
            )
        }}
      />

      {locationQuickBar}

      {isMember && room.members.length > 1 && missingLocationMembers.length > 0 ? (
        <p className="mb-3 rounded-control border border-star/40 bg-star/10 px-3 py-2 text-xs text-foreground">
          Chưa ghim vị trí:{" "}
          <strong>
            {missingLocationMembers
              .slice(0, 4)
              .map((member) => member.displayName)
              .join(", ")}
            {missingLocationMembers.length > 4
              ? ` và ${missingLocationMembers.length - 4} người khác`
              : ""}
          </strong>{" "}
          - nhắc họ chọn "GPS hiện tại" hoặc địa danh để khoảng cách công bằng chính xác hơn.
        </p>
      ) : null}

      {isDesktop ? (
        desktopMapOpen ? (
          <SplitLayout ratio="5-7" gap="lg">
            <StickyAside span={5}>
              <SurfaceCard padding="md">{mainPanel}</SurfaceCard>
            </StickyAside>
            <SplitMain span={7}>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">
                  Bản đồ nhóm ({locatedMembersCount} người đã ghim · {recommendedItems.length} quán
                  đề xuất)
                </p>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setDesktopMapOpen(false)}
                >
                  <ChevronUpIcon className="size-3.5" aria-hidden="true" />
                  Thu gọn bản đồ
                </Button>
              </div>
              <RoomGroupMap
                members={room.members}
                scoredCandidates={scoredCandidates}
                recommendedItems={recommendedItems}
                meetingPoint={meetingPoint}
                selectedPlaceId={selectedPlaceId}
                isMember={isMember}
                onSelectPlace={setSelectedPlaceId}
                onPickMyLocation={handlePickMyLocation}
                onUseDeviceLocation={handleUseDeviceLocation}
                isLocating={isLocating}
                className="h-[calc(100dvh-15rem)] min-h-[520px] w-full"
              />
            </SplitMain>
          </SplitLayout>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setDesktopMapOpen(true)}
              >
                <MapIcon className="size-4" aria-hidden="true" />
                Hiện bản đồ nhóm ({locatedMembersCount} người · {recommendedItems.length} quán)
              </Button>
            </div>
            <SurfaceCard padding="md">{mainPanel}</SurfaceCard>
          </div>
        )
      ) : (
        <div className="space-y-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full gap-2 border-primary/40 bg-primary/5 text-primary hover:bg-primary/10"
            onClick={() => setMobileMapOpen(true)}
          >
            <MapIcon className="size-4" aria-hidden="true" />
            Xem bản đồ nhóm ({locatedMembersCount} người · {recommendedItems.length} quán)
          </Button>

          <SurfaceCard padding="md">{mainPanel}</SurfaceCard>

          <Drawer open={mobileMapOpen} onOpenChange={setMobileMapOpen}>
            <DrawerContent className="h-[85dvh] max-h-[85dvh]">
              <DrawerHeader className="pb-2">
                <DrawerTitle>Bản đồ nhóm · {room.name}</DrawerTitle>
                <DrawerDescription>
                  Xem vị trí các thành viên, điểm hẹn trung tâm hoặc chạm bản đồ để đặt vị trí
                </DrawerDescription>
              </DrawerHeader>
              <div className="min-h-0 flex-1 px-4 pb-4">
                <RoomGroupMap
                  members={room.members}
                  scoredCandidates={scoredCandidates}
                  recommendedItems={recommendedItems}
                  meetingPoint={meetingPoint}
                  selectedPlaceId={selectedPlaceId}
                  isMember={isMember}
                  onSelectPlace={setSelectedPlaceId}
                  onPickMyLocation={handlePickMyLocation}
                  onUseDeviceLocation={handleUseDeviceLocation}
                  isLocating={isLocating}
                  className="h-full min-h-[380px] w-full"
                />
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      )}
    </PageContainer>
  )
}
