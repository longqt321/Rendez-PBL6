import { useRef, useState } from "react"
import { Link, useLocation } from "react-router"
import { SendIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { MAX_CAPTION_LENGTH } from "@/lib/constants"
import { loginRedirectUrl } from "@/lib/axios"
import { useMe } from "@/features/profile/hooks/use-me"
import { toast } from "sonner"
import { useCreateComment } from "../hooks/use-create-comment"
import type { Comment } from "../types/comment"

interface CommentComposerProps {
  postId: string

  replyTo: Comment | null
  onCancelReply: () => void
}

export function CommentComposer({ postId, replyTo, onCancelReply }: CommentComposerProps) {
  const [body, setBody] = useState("")
  const createComment = useCreateComment(postId)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const location = useLocation()
  const { data: me, isPending: mePending } = useMe()

  const handleSubmit = () => {
    const text = body.trim()
    if (text.length === 0) return

    createComment.mutate(
      { body: text, parentId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setBody("")
          onCancelReply()
        },
        onError: () => {
          toast.error("Không gửi được bình luận. Thử lại nhé.")
        },
      },
    )
  }

  if (!mePending && !me) {
    return (
      <p className="py-2 text-center text-xs text-muted-foreground">
        <Link
          to={loginRedirectUrl(`${location.pathname}${location.search}`)}
          className="font-medium text-foreground underline underline-offset-4"
        >
          Đăng nhập để bình luận
        </Link>
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      {replyTo !== null && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          Đang trả lời @{replyTo.author.handle}
          <Button variant="link" size="xs" onClick={onCancelReply}>
            Huỷ
          </Button>
        </p>
      )}

      <div className="flex items-end gap-2">
        <Textarea
          ref={textareaRef}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={
            replyTo !== null ? `Trả lời @${replyTo.author.handle}…` : "Viết bình luận của bạn…"
          }
          aria-label="Nội dung bình luận"
          maxLength={MAX_CAPTION_LENGTH}
          rows={1}
          className="min-h-9"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              if (event.nativeEvent.isComposing || event.keyCode === 229) return
              event.preventDefault()
              handleSubmit()
            }
          }}
        />

        <Button
          size="icon"
          aria-label="Gửi bình luận"
          disabled={createComment.isPending || body.trim().length === 0}
          onClick={handleSubmit}
        >
          {createComment.isPending ? (
            <Spinner aria-label="Đang gửi bình luận" />
          ) : (
            <SendIcon aria-hidden="true" />
          )}
        </Button>
      </div>
    </div>
  )
}
