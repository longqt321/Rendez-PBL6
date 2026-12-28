import { useState } from "react"
import { CheckIcon, CopyIcon, LogOutIcon, UsersIcon } from "lucide-react"
import { SurfaceCard } from "@/components/layout/page-primitives"
import { ShareButton } from "@/components/shared/share-button"
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from "@/components/ui/avatar"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MAX_MEMBER_NAME_LENGTH } from "@/lib/constants"
import { formatInitials } from "@/lib/format"
import type { Room } from "../types/room"

interface RoomHeaderProps {
  readonly room: Room
  readonly isMember: boolean
  readonly defaultDisplayName?: string
  readonly copiedCode: boolean
  readonly onCopyCode: (code: string) => void
  readonly onJoin: (name: string) => Promise<void>
  readonly onLeave: () => void
}

export function RoomHeader({
  room,
  isMember,
  defaultDisplayName = "",
  copiedCode,
  onCopyCode,
  onJoin,
  onLeave,
}: RoomHeaderProps) {
  const [joinNameDraft, setJoinNameDraft] = useState<string | null>(null)
  const joinName = joinNameDraft ?? defaultDisplayName

  return (
    <SurfaceCard variant="accent" padding="sm" className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{room.name}</h1>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => onCopyCode(room.code)}
                  className="h-6 gap-1.5 rounded-full px-2.5 font-mono text-xs"
                  aria-label={`Sao chép mã phòng ${room.code}`}
                />
              }
            >
              <span>{room.code}</span>
              {copiedCode ? (
                <CheckIcon className="size-3 text-primary" aria-hidden="true" />
              ) : (
                <CopyIcon className="size-3 opacity-70" aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>Bấm để sao chép mã phòng</TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-2 pl-1">
            <AvatarGroup>
              {room.members.map((member) => (
                <Tooltip key={member.id}>
                  <TooltipTrigger
                    render={
                      <Avatar size="sm" className="ring-2 ring-background">
                        {member.avatarUrl ? (
                          <AvatarImage src={member.avatarUrl} alt={member.displayName} />
                        ) : null}
                        <AvatarFallback className="bg-secondary text-xs font-bold">
                          {formatInitials(member.displayName)}
                        </AvatarFallback>
                      </Avatar>
                    }
                  />
                  <TooltipContent>
                    {member.displayName}
                    {member.lat != null ? " · Đã chia sẻ vị trí" : ""}
                  </TooltipContent>
                </Tooltip>
              ))}
            </AvatarGroup>
            <span className="text-xs font-medium text-muted-foreground">
              {room.members.length} thành viên
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ShareButton
            title={`Vào phòng nhóm “${room.name}”`}
            url={`/rooms/${room.code}?join=1`}
            label="Mời bạn bè"
          />
          {isMember ? (
            <AlertDialog>
              <AlertDialogTrigger
                render={
                  <Button variant="outline" size="xs">
                    <LogOutIcon className="size-3.5" aria-hidden="true" />
                    Rời phòng
                  </Button>
                }
              />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Rời phòng “{room.name}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Bạn sẽ rời khỏi phòng và không còn thấy cập nhật của nhóm cho đến khi vào lại
                    bằng mã phòng.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Ở lại</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={() => onLeave()}>
                    Rời phòng
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <div className="flex items-center gap-1.5">
              <Input
                placeholder="Nhập tên bạn"
                maxLength={MAX_MEMBER_NAME_LENGTH}
                autoComplete="off"
                className="h-7 w-32 bg-card text-xs"
                value={joinName}
                onChange={(event) => setJoinNameDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.keyCode === 229) return
                  if (event.key === "Enter" && joinName.trim()) {
                    void onJoin(joinName)
                  }
                }}
                aria-label="Tên hiển thị của bạn"
              />
              <Button
                size="xs"
                disabled={!joinName.trim()}
                onClick={() => {
                  void onJoin(joinName)
                }}
              >
                <UsersIcon className="size-3.5" aria-hidden="true" />
                Tham gia
              </Button>
            </div>
          )}
        </div>
      </div>
    </SurfaceCard>
  )
}
