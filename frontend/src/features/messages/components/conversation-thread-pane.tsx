import { Fragment, useEffect, useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowLeftIcon,
  BanIcon,
  CheckCheckIcon,
  ExternalLinkIcon,
  MessageCircleIcon,
  SendIcon,
} from "lucide-react"
import { useForm } from "react-hook-form"
import { Link, useNavigate } from "react-router"
import { toast } from "sonner"
import { sendDirectMessageInputSchema, type SendDirectMessageInput } from "@rendez/schema"
import { ErrorState } from "@/components/shared/error-state"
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useMe } from "@/features/profile/hooks/use-me"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useBlockUser, useConversationThread, useSendDirectMessage } from "../hooks/use-messages"
import { MessageAttachmentCard } from "./message-attachment-card"

const INTERNAL_PATH_RE = /(\/(?:discover|rooms|post|collections|u)\/[A-Za-z0-9_-]+)/g

function renderMessageBody(body: string, isMine: boolean) {
  const parts = body.split(INTERNAL_PATH_RE)
  if (parts.length === 1) return body
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <Link
        key={`${part}-${idx}`}
        to={part}
        className={cn(
          "font-medium underline underline-offset-2",
          isMine ? "text-primary-foreground" : "text-primary",
        )}
      >
        {part}
      </Link>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  )
}

export function ConversationThreadPane({ handle }: { readonly handle: string }) {
  const navigate = useNavigate()
  const { data: me } = useMe()
  const { data, isPending, isError, refetch } = useConversationThread(handle)
  const sendMessage = useSendDirectMessage(handle)
  const blockUserMutation = useBlockUser(handle)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const form = useForm<SendDirectMessageInput>({
    resolver: zodResolver(sendDirectMessageInputSchema),
    defaultValues: { body: "" },
  })

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [data?.items.length, handle])

  useEffect(() => {
    form.reset({ body: "" })
  }, [handle, form])

  if (isPending) {
    return (
      <div className="flex h-full flex-col gap-3 p-5">
        <div className="flex items-center gap-3 border-b border-border pb-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <div className="flex-1 space-y-3 pt-2">
          <Skeleton className="h-12 w-2/3 rounded-surface" />
          <Skeleton className="ml-auto h-12 w-1/2 rounded-surface" />
          <Skeleton className="h-12 w-3/5 rounded-surface" />
        </div>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <ErrorState
          variant="plain"
          title="Không mở được cuộc trò chuyện"
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  function onSubmit(values: SendDirectMessageInput) {
    sendMessage.mutate(values, {
      onSuccess: () => form.reset({ body: "" }),
      onError: () => toast.error("Không gửi được tin nhắn, thử lại nhé"),
    })
  }

  function handleConfirmBlock() {
    blockUserMutation.mutate(undefined, {
      onSuccess: () => {
        setConfirmBlock(false)
        toast.success(`Đã chặn @${data?.peer.handle}`)
        void navigate("/messages")
      },
      onError: () => {
        toast.error("Không thể chặn người dùng lúc này")
      },
    })
  }

  const lastOutgoingIndex = data.items.reduce(
    (lastIdx, item, idx) => (item.senderId === me?.id ? idx : lastIdx),
    -1,
  )

  return (
    <div className="flex h-full flex-col bg-background/40">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-card/80 px-4 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            nativeButton={false}
            aria-label="Về danh sách tin nhắn"
            render={<Link to="/messages" />}
          >
            <ArrowLeftIcon aria-hidden="true" />
          </Button>
          <Link to={`/u/${data.peer.handle}`} className="group flex min-w-0 items-center gap-2.5">
            <Avatar size="default">
              {data.peer.avatarUrl ? (
                <AvatarImage src={data.peer.avatarUrl} alt={data.peer.name} />
              ) : null}
              <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
                {data.peer.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold group-hover:underline">
                {data.peer.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">@{data.peer.handle}</p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="xs"
            nativeButton={false}
            render={<Link to={`/u/${data.peer.handle}`} />}
          >
            <span>Hồ sơ</span>
            <ExternalLinkIcon className="size-3" aria-hidden="true" />
          </Button>

          <AlertDialog open={confirmBlock} onOpenChange={setConfirmBlock}>
            <AlertDialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="xs"
                  className="text-muted-foreground hover:text-destructive"
                />
              }
            >
              <BanIcon className="size-3.5" aria-hidden="true" />
              <span>Chặn</span>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Chặn @{data.peer.handle}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Sau khi chặn, hai bên sẽ không thể nhắn tin hay thấy nhau trong danh sách trò
                  chuyện.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Huỷ</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={blockUserMutation.isPending}
                  onClick={handleConfirmBlock}
                >
                  Xác nhận chặn
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-2 p-4">
          {data.items.length === 0 ? (
            <Empty className="border-0 py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageCircleIcon />
                </EmptyMedia>
                <EmptyTitle>Chưa có tin nhắn</EmptyTitle>
                <EmptyDescription>
                  Gửi tin nhắn để bắt đầu trao đổi với {data.peer.name}.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            data.items.map((msg, idx) => {
              const isMine = msg.senderId === me?.id
              const prevSameSender = idx > 0 && data.items[idx - 1]?.senderId === msg.senderId
              const nextSameSender =
                idx < data.items.length - 1 && data.items[idx + 1]?.senderId === msg.senderId
              const showTime = !nextSameSender
              const showReadReceipt = isMine && idx === lastOutgoingIndex && msg.readAt !== null

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex flex-col",
                    isMine ? "items-end" : "items-start",
                    prevSameSender ? "mt-0.5" : "mt-3",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words shadow-xs",
                      isMine
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-foreground",
                      isMine && nextSameSender && "rounded-br-md",
                      isMine && prevSameSender && "rounded-tr-md",
                      !isMine && nextSameSender && "rounded-bl-md",
                      !isMine && prevSameSender && "rounded-tl-md",
                    )}
                  >
                    {msg.body ? (
                      <p className="whitespace-pre-wrap">{renderMessageBody(msg.body, isMine)}</p>
                    ) : null}
                    {msg.attachment ? (
                      <MessageAttachmentCard attachment={msg.attachment} isMine={isMine} />
                    ) : null}
                  </div>
                  {showTime ? (
                    <div className="mt-1 flex items-center gap-1 px-1 text-xs text-muted-foreground">
                      <span>{formatRelativeTime(msg.createdAt)}</span>
                      {showReadReceipt ? (
                        <span className="inline-flex items-center gap-0.5 text-primary">
                          · <CheckCheckIcon className="size-3.5" aria-hidden="true" /> Đã xem
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <form
        onSubmit={(e) => void form.handleSubmit(onSubmit)(e)}
        className="border-t border-border bg-card/90 p-3 backdrop-blur"
      >
        <div className="flex items-center gap-2">
          <Input
            placeholder={`Nhắn tin cho ${data.peer.name}...`}
            aria-label="Nội dung tin nhắn"
            autoComplete="off"
            aria-invalid={Boolean(form.formState.errors.body)}
            aria-describedby={form.formState.errors.body ? "dm-body-error" : undefined}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                void form.handleSubmit(onSubmit)()
              }
            }}
            {...form.register("body")}
          />
          <Button
            type="submit"
            size="icon"
            className="shrink-0 rounded-full"
            disabled={sendMessage.isPending}
            aria-label="Gửi tin nhắn"
          >
            {sendMessage.isPending ? (
              <Spinner aria-label="Đang gửi tin nhắn" />
            ) : (
              <SendIcon className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
        <FieldError id="dm-body-error" errors={[form.formState.errors.body]} className="mt-1" />
      </form>
    </div>
  )
}
