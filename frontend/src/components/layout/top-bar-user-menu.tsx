import { useState } from "react"
import { useTheme } from "next-themes"
import {
  BellIcon,
  BookmarkIcon,
  FileTextIcon,
  LogInIcon,
  LogOutIcon,
  MessageCircleIcon,
  MoonIcon,
  PaletteIcon,
  SettingsIcon,
  SunIcon,
  UserIcon,
  UserPlusIcon,
} from "lucide-react"
import { Link, useNavigate } from "react-router"
import { toast } from "sonner"
import { useSkin } from "@/app/providers/skin-context"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { useLogout } from "@/features/auth/hooks/use-logout"
import { useUnreadMessagesCount } from "@/features/messages/hooks/use-messages"
import { useMarkAllNotificationsRead } from "@/features/notification/hooks/use-mark-all-notifications-read"
import {
  useNotifications,
  useUnreadNotificationCount,
} from "@/features/notification/hooks/use-notifications"
import { useMe } from "@/features/profile/hooks/use-me"
import { isUnauthorizedError } from "@/lib/axios"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export function MessagesNavButton() {
  const { data: me } = useMe()
  const unread = useUnreadMessagesCount(Boolean(me))

  if (!me) return null

  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={unread > 0 ? `Tin nhắn (${unread} chưa đọc)` : "Tin nhắn"}
      className="relative min-h-11 min-w-11 rounded-full sm:size-10 sm:min-h-0 sm:min-w-0"
      render={<Link to="/messages" />}
    >
      <MessageCircleIcon className="size-4" aria-hidden="true" />
      {unread > 0 ? (
        <Badge
          variant="destructive"
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-xs font-bold tabular-nums ring-2 ring-background"
        >
          {unread > 99 ? "99+" : unread}
        </Badge>
      ) : null}
    </Button>
  )
}

export function NotificationBellButton() {
  const { data: me } = useMe()
  const { data: unread = 0 } = useUnreadNotificationCount()
  const { notifications, isPending } = useNotifications()
  const markAllRead = useMarkAllNotificationsRead()
  const [open, setOpen] = useState(false)

  if (!me) return null

  const recent = notifications.slice(0, 5)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={unread > 0 ? `Thông báo (${unread} chưa đọc)` : "Thông báo"}
            className="relative min-h-11 min-w-11 rounded-full sm:size-10 sm:min-h-0 sm:min-w-0"
          />
        }
      >
        <BellIcon className="size-4" aria-hidden="true" />
        {unread > 0 ? (
          <Badge
            variant="destructive"
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-xs font-bold tabular-nums ring-2 ring-background"
          >
            {unread > 99 ? "99+" : unread}
          </Badge>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 sm:w-96">
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-sm font-bold">Thông báo</span>
            {unread > 0 ? (
              <Badge variant="secondary" className="text-xs">
                {unread} mới
              </Badge>
            ) : null}
          </div>
          {unread > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            >
              Đọc tất cả
            </Button>
          ) : null}
        </div>
        <div className="max-h-80 divide-y divide-border/60 overflow-y-auto p-1">
          {isPending ? (
            <div className="flex items-center justify-center py-8">
              <Spinner className="size-4" aria-label="Đang tải thông báo" />
            </div>
          ) : recent.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">Chưa có thông báo nào</p>
          ) : (
            recent.map((n) => {
              const href =
                n.kind === "place-suggestion"
                  ? "/notification"
                  : n.kind === "direct-message"
                    ? n.actorHandle
                      ? `/messages/${n.actorHandle}`
                      : "/messages"
                    : n.kind === "room-event"
                      ? `/rooms/${n.roomCode}`
                      : n.kind === "follow" && n.actorHandle
                        ? `/u/${n.actorHandle}`
                        : "postId" in n && n.postId
                          ? `/post/${n.postId}`
                          : "/notification"

              const text =
                n.kind === "place-suggestion"
                  ? `Gợi ý quán cho bài đăng của bạn: ${n.suggestions[0]?.place.name ?? ""}`
                  : n.kind === "system"
                    ? n.title
                    : n.kind === "direct-message"
                      ? `${n.actorName} đã gửi tin nhắn cho bạn`
                      : n.kind === "room-event"
                        ? `Phòng ${n.roomName}: ${n.eventType === "room_finalized" ? "Đã chốt quán" : "Mở bình chọn"}`
                        : `${n.actorName} ${n.kind === "like" ? "đã thích bài đăng" : n.kind === "comment" ? "đã bình luận" : "đã theo dõi bạn"}`

              return (
                <Link
                  key={n.id}
                  to={href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-control p-2 text-xs transition-colors hover:bg-muted/60",
                    !n.read && "bg-primary/5 font-medium",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-foreground">{text}</p>
                    <p className="mt-0.5 text-muted-foreground">
                      {formatRelativeTime(n.createdAt)}
                    </p>
                  </div>
                  {!n.read ? (
                    <span
                      className="mt-1 size-1.5 shrink-0 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </Link>
              )
            })
          )}
        </div>
        <div className="border-t border-border p-2">
          <Button
            size="xs"
            variant="outline"
            className="w-full justify-center"
            nativeButton={false}
            render={<Link to="/notification" onClick={() => setOpen(false)} />}
          >
            Xem tất cả thông báo
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function UserMenu() {
  const { skin, setSkin } = useSkin()
  const { resolvedTheme, setTheme } = useTheme()
  const { data: me, isPending, error, refetch } = useMe()
  const { mutate: logout, isPending: isLoggingOut } = useLogout()
  const navigate = useNavigate()
  const isDark = resolvedTheme === "dark"

  const handleLogout = () => {
    logout(undefined, {
      onSuccess: () => {
        toast.success("Đã đăng xuất")
        void navigate("/")
      },
    })
  }

  // Khách chưa đăng nhập: hiện nút "Đăng nhập" lộ thiên + nút chuyển bảng màu & sáng/tối
  if (!isPending && !me && isUnauthorizedError(error)) {
    return (
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-full"
          onClick={() => setSkin(skin === "default" ? "retro" : "default")}
          aria-label={skin === "default" ? "Chuyển bảng màu Hiện đại" : "Chuyển bảng màu Ấm áp"}
        >
          <PaletteIcon className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-full"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
        >
          {isDark ? (
            <SunIcon className="size-4" aria-hidden="true" />
          ) : (
            <MoonIcon className="size-4" aria-hidden="true" />
          )}
        </Button>
        <Button size="sm" className="rounded-full px-3.5" render={<Link to="/login" />}>
          <LogInIcon className="size-3.5" aria-hidden="true" />
          <span>Đăng nhập</span>
        </Button>
      </div>
    )
  }

  let menuContent: React.ReactNode
  if (isPending) {
    menuContent = (
      <DropdownMenuItem disabled>
        <Spinner aria-label="Đang tải hồ sơ" />
        Đang tải hồ sơ…
      </DropdownMenuItem>
    )
  } else if (me) {
    menuContent = (
      <>
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block text-sm font-semibold">{me.name}</span>
            <span className="block text-xs font-normal text-muted-foreground">@{me.handle}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link to="/profile" />}>
            <UserIcon />
            Trang cá nhân
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link to="/saved" />}>
            <BookmarkIcon />
            Địa điểm & Bộ sưu tập
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link to="/messages" />}>
            <MessageCircleIcon />
            Tin nhắn
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setTheme(isDark ? "light" : "dark")}>
          {isDark ? <SunIcon /> : <MoonIcon />}
          {isDark ? "Chuyển giao diện sáng" : "Chuyển giao diện tối"}
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <PaletteIcon />
            Bảng màu ({skin === "default" ? "Ấm áp" : "Hiện đại"})
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={skin}
              onValueChange={(value) => setSkin(value as typeof skin)}
            >
              <DropdownMenuRadioItem value="default">Ấm áp (Terracotta)</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="retro">Hiện đại (Cobalt)</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem render={<Link to="/settings" />}>
          <SettingsIcon />
          Cài đặt
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link to="/terms" />}>
          <FileTextIcon />
          Điều khoản sử dụng
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={isLoggingOut} onClick={handleLogout}>
          <LogOutIcon />
          {isLoggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
        </DropdownMenuItem>
      </>
    )
  } else {
    menuContent = (
      <>
        <DropdownMenuItem onClick={() => void navigate("/login")}>
          <LogInIcon />
          Đăng nhập
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void navigate("/register")}>
          <UserPlusIcon />
          Đăng ký
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void refetch()}>
          <UserIcon />
          Thử tải lại hồ sơ
        </DropdownMenuItem>
      </>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label="Mở menu người dùng"
            className="min-h-11 min-w-11 gap-2 rounded-full px-1.5 sm:h-10 sm:min-h-0 sm:min-w-0 md:pr-3"
          />
        }
      >
        <Avatar size="default">
          {me?.avatarUrl ? <AvatarImage src={me.avatarUrl} alt={me.name} /> : null}
          <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
            {me?.initials ?? <UserIcon className="size-4" />}
          </AvatarFallback>
        </Avatar>
        {me ? (
          <span className="hidden max-w-28 truncate text-xs font-semibold md:inline">
            {me.name}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {menuContent}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
