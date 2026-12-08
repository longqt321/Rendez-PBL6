import { useMemo, useState } from "react"
import { MessageCircleIcon, SearchIcon } from "lucide-react"
import { Link, useParams } from "react-router"
import { PageContainer, SurfaceCard } from "@/components/layout/page-primitives"
import { ErrorState } from "@/components/shared/error-state"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMe } from "@/features/profile/hooks/use-me"
import { useUserSuggestions } from "@/features/search/hooks/use-user-suggestions"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { ConversationThreadPane } from "../components/conversation-thread-pane"
import { useConversations, useDirectMessageEvents } from "../hooks/use-messages"

export function MessagesPage() {
  const { handle } = useParams<{ handle?: string }>()
  const [search, setSearch] = useState("")
  const [activeFolder, setActiveFolder] = useState<"primary" | "requests">("primary")
  const { data: me } = useMe()
  useDirectMessageEvents()
  const { data: conversations, isPending, isError, refetch } = useConversations(activeFolder)
  const { data: userSuggestions } = useUserSuggestions()

  const filteredConversations = useMemo(() => {
    if (!conversations) return []
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter(
      (c) => c.peer.name.toLowerCase().includes(q) || c.peer.handle.toLowerCase().includes(q),
    )
  }, [conversations, search])

  const quickStartPeers = useMemo(() => {
    const existingIds = new Set((conversations ?? []).map((c) => c.peer.id))
    const q = search.trim().toLowerCase().replace(/^@/, "")
    return (userSuggestions ?? [])
      .map((s) => s.user)
      .filter((u) => {
        if (u.id === me?.id || existingIds.has(u.id)) return false
        if (!q) return true
        return u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q)
      })
      .slice(0, 6)
  }, [userSuggestions, conversations, me?.id, search])

  const directHandleQuery = useMemo(() => {
    const clean = search.trim().replace(/^@/, "")
    if (!clean || !/^[a-zA-Z0-9._-]{2,32}$/.test(clean)) return null
    if (clean.toLowerCase() === me?.handle.toLowerCase()) return null
    const alreadyInFiltered =
      filteredConversations.some((c) => c.peer.handle.toLowerCase() === clean.toLowerCase()) ||
      quickStartPeers.some((u) => u.handle.toLowerCase() === clean.toLowerCase())
    return alreadyInFiltered ? null : clean
  }, [search, me?.handle, filteredConversations, quickStartPeers])

  const totalUnread = useMemo(
    () => (conversations ?? []).reduce((sum, item) => sum + item.unreadCount, 0),
    [conversations],
  )

  return (
    <PageContainer size="wide" padded="compact">
      <SurfaceCard
        padding="none"
        className="overflow-hidden border-border/80 shadow-(--shadow-soft)"
      >
        <div className="grid h-[calc(100dvh-7.5rem)] min-h-[520px] grid-cols-1 md:grid-cols-[320px_1fr]">
          <div
            aria-label="Danh sách cuộc trò chuyện"
            className={cn(
              "flex min-h-0 flex-col border-b border-border bg-card md:border-r md:border-b-0",
              handle ? "hidden md:flex" : "flex",
            )}
          >
            <div className="space-y-3 border-b border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-xl font-bold tracking-tight">Tin nhắn</h1>
                {totalUnread > 0 ? (
                  <Badge variant="default" className="rounded-full px-2 py-0.5 text-xs">
                    {totalUnread} chưa đọc
                  </Badge>
                ) : null}
              </div>

              <Tabs
                value={activeFolder}
                onValueChange={(val) => setActiveFolder(val as "primary" | "requests")}
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="primary">Hộp thư chính</TabsTrigger>
                  <TabsTrigger value="requests">Tin nhắn chờ</TabsTrigger>
                </TabsList>
              </Tabs>

              <InputGroup>
                <InputGroupAddon align="inline-start">
                  <SearchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </InputGroupAddon>
                <InputGroupInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên hoặc @handle..."
                  aria-label="Tìm cuộc trò chuyện"
                />
              </InputGroup>
            </div>

            <ScrollArea className="min-h-0 flex-1">
              {isPending ? (
                <div className="space-y-2 p-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={`skel-conv-${i}`} className="flex items-center gap-3 p-2">
                      <Skeleton className="size-10 rounded-full" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-40" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : isError ? (
                <div className="p-4">
                  <ErrorState
                    variant="plain"
                    title="Không tải được tin nhắn"
                    onRetry={() => void refetch()}
                  />
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-5 text-center text-sm text-muted-foreground">
                  {search.trim()
                    ? "Không tìm thấy cuộc trò chuyện phù hợp."
                    : activeFolder === "requests"
                      ? "Không có tin nhắn chờ nào."
                      : "Chưa có cuộc trò chuyện nào."}
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {filteredConversations.map((conv) => {
                    const active = conv.peer.handle === handle
                    return (
                      <li key={conv.peer.id}>
                        <Link
                          to={`/messages/${conv.peer.handle}`}
                          className={cn(
                            "flex items-center gap-3 border-l-2 border-transparent px-4 py-3 transition-colors hover:bg-muted/50",
                            active && "border-l-primary bg-primary/8",
                          )}
                        >
                          <Avatar size="default">
                            {conv.peer.avatarUrl ? (
                              <AvatarImage src={conv.peer.avatarUrl} alt={conv.peer.name} />
                            ) : null}
                            <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
                              {conv.peer.initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-semibold">{conv.peer.name}</p>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {formatRelativeTime(conv.lastMessage.createdAt)}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p
                                className={cn(
                                  "truncate text-xs",
                                  conv.unreadCount > 0
                                    ? "font-medium text-foreground"
                                    : "text-muted-foreground",
                                )}
                              >
                                {conv.lastMessage.senderId === me?.id ? "Bạn: " : ""}
                                {conv.lastMessage.body ||
                                  (conv.lastMessage.attachment ? "[Đính kèm]" : "")}
                              </p>
                              {conv.unreadCount > 0 ? (
                                <Badge
                                  variant="default"
                                  className="h-5 min-w-5 shrink-0 justify-center rounded-full px-1.5 py-0 text-xs"
                                >
                                  {conv.unreadCount}
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}

              {directHandleQuery ? (
                <div className="border-t border-border/70 p-3">
                  <Link
                    to={`/messages/${directHandleQuery}`}
                    className="flex items-center justify-between gap-2 rounded-control border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-xs font-medium text-primary hover:bg-primary/10"
                  >
                    <span className="truncate">Nhắn tin trực tiếp với @{directHandleQuery}</span>
                    <MessageCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}

              {quickStartPeers.length > 0 ? (
                <div className="border-t border-border/70 p-4">
                  <p className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {search.trim() ? "Người dùng phù hợp" : "Gợi ý bắt đầu trò chuyện"}
                  </p>
                  <ul className="space-y-1.5">
                    {quickStartPeers.map((user) => (
                      <li key={user.id}>
                        <Link
                          to={`/messages/${user.handle}`}
                          className="flex items-center gap-2.5 rounded-control px-2 py-1.5 text-sm transition-colors hover:bg-muted/60"
                        >
                          <Avatar size="sm">
                            {user.avatarUrl ? (
                              <AvatarImage src={user.avatarUrl} alt={user.name} />
                            ) : null}
                            <AvatarFallback className="bg-secondary text-xs font-semibold">
                              {user.initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">@{user.handle}</p>
                          </div>
                          <MessageCircleIcon
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </ScrollArea>
          </div>

          <section
            className={cn(
              "min-h-0",
              !handle ? "hidden md:flex md:items-center md:justify-center" : "flex flex-col",
            )}
          >
            {handle ? (
              <ConversationThreadPane handle={handle} />
            ) : (
              <Empty className="border-0 py-16">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MessageCircleIcon />
                  </EmptyMedia>
                  <EmptyTitle>Chọn một cuộc trò chuyện</EmptyTitle>
                  <EmptyDescription>
                    Chọn từ danh sách bên trái hoặc bấm vào người bạn gợi ý để nhắn tin ngay.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </section>
        </div>
      </SurfaceCard>
    </PageContainer>
  )
}
