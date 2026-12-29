import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { MAX_MEMBER_NAME_LENGTH } from "@/lib/constants"
import type { JoinRoomStatus } from "../hooks/use-rooms"

interface RoomJoinDialogProps {
  readonly open: boolean
  readonly roomName: string
  readonly onDismiss: () => void
  readonly onJoin: (name: string) => Promise<JoinRoomStatus>
}

export function RoomJoinDialog({ open, roomName, onDismiss, onJoin }: RoomJoinDialogProps) {
  const [joinModalName, setJoinModalName] = useState("")
  const [joinModalError, setJoinModalError] = useState<string | null>(null)

  async function handleSubmit() {
    const name = joinModalName.trim()
    if (!name) {
      setJoinModalError("Nhập tên hiển thị của bạn")
      return
    }
    try {
      const result = await onJoin(name)
      if (result === "duplicate") {
        setJoinModalError("Tên này đã có người dùng trong phòng, chọn tên khác")
        return
      }
      if (result === "not-found") {
        setJoinModalError("Không tìm thấy phòng này")
        return
      }
      toast.success("Đã vào phòng nhóm")
      onDismiss()
    } catch (error) {
      setJoinModalError(error instanceof Error ? error.message : "Không vào được phòng")
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setJoinModalError(null)
          return
        }
        onDismiss()
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Tham gia “{roomName}”</DialogTitle>
          <DialogDescription>
            Nhập tên hiển thị để bạn bè trong phòng nhận ra bạn.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSubmit()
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
            <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
              Để sau
            </Button>
            <Button type="submit" size="sm">
              Tham gia
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
