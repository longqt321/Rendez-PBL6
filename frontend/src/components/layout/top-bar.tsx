import { useEffect, useRef, useState } from "react"
import { useLocalStorage } from "@uidotdev/usehooks"
import { ClockIcon, CompassIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react"
import { Link, NavLink, useLocation, useNavigate } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { useRooms } from "@/features/rooms/hooks/use-rooms"
import { useSearchQuerySync } from "@/features/search/hooks/use-search-query-sync"
import { useIsDesktop } from "@/hooks/use-breakpoint"
import { useMobileGpsAutoSync } from "@/hooks/use-user-location"
import { cn } from "@/lib/utils"
import { NAV_ITEMS, PRIMARY_TOP_NAV_ITEMS } from "./nav-items"
import { Brand } from "./shell-nav"
import { MessagesNavButton, NotificationBellButton, UserMenu } from "./top-bar-user-menu"

const QUICK_SEARCH_SUGGESTIONS = [
  "Gà rán Hawa",
  "Trà sữa",
  "Mì Quảng",
  "Cà phê yên tĩnh",
  "Quán ăn mở khuya",
  "Bánh xèo",
] as const

export function TopBar() {
  useMobileGpsAutoSync()
  const isDesktop = useIsDesktop()
  const location = useLocation()
  const { draft, setDraft, submit, goToUnifiedSearch, clear, isFilterPage } = useSearchQuerySync()
  const [recentSearches, setRecentSearches] = useLocalStorage<string[]>("recent-searches", [])
  const { activeCode, getRoom } = useRooms()
  const activeRoom = activeCode ? getRoom(activeCode) : undefined
  const navigate = useNavigate()
  const [commandOpen, setCommandOpen] = useState(false)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const searchBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSuggestOpen(false)
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  const addRecentSearch = (term: string) => {
    const clean = term.trim()
    if (!clean) return
    setRecentSearches((prev = []) =>
      [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 8),
    )
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 md:h-auto md:gap-3 md:px-4 md:py-3 lg:px-8">
        {!isDesktop ? (
          <Link
            to="/discover"
            aria-label="Trang chủ Rendez"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs"
          >
            <CompassIcon className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <div className="shrink-0">
            <Brand />
          </div>
        )}

        {/* Top Header Navigation trên Desktop */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 lg:flex">
          {PRIMARY_TOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const targetTo =
              item.to === "/rooms" && activeRoom ? `/rooms/${activeRoom.code}` : item.to
            return (
              <NavLink
                key={item.to}
                to={targetTo}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                    isActive
                      ? "bg-primary/12 font-semibold text-primary"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )
                }
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.to === "/rooms" && activeRoom ? (
                  <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 font-mono text-xs">
                    {activeRoom.code}
                  </Badge>
                ) : null}
              </NavLink>
            )
          })}
        </nav>

        <div ref={searchBoxRef} className="relative min-w-0 flex-1 lg:max-w-md xl:max-w-lg">
          <form
            role="search"
            className="flex-1"
            onSubmit={(event) => {
              event.preventDefault()
              setSuggestOpen(false)
              if (draft.trim()) {
                addRecentSearch(draft)
                submit()
              }
            }}
          >
            <InputGroup className="h-9 rounded-full bg-card/90 shadow-xs md:h-10">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                name="q"
                value={draft}
                className="[&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
                onFocus={() => setSuggestOpen(true)}
                onChange={(event) => {
                  setDraft(event.target.value)
                  setSuggestOpen(true)
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.keyCode === 229) return
                  if (event.key === "Escape") {
                    setSuggestOpen(false)
                    return
                  }
                  if (event.key === "Enter") {
                    event.preventDefault()
                    setSuggestOpen(false)
                    if (draft.trim()) {
                      addRecentSearch(draft)
                      submit()
                    }
                  }
                }}
                placeholder={
                  !isDesktop
                    ? "Tìm quán…"
                    : isFilterPage
                      ? "Tìm quán, món ăn, quận, mức giá…"
                      : "Tìm quán, bài đăng, người dùng…"
                }
                aria-label="Tìm kiếm"
              />
              {draft ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    className="rounded-full text-muted-foreground"
                    onClick={clear}
                    aria-label="Xoá từ khoá tìm kiếm"
                  >
                    <XIcon className="size-3.5" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
              <InputGroupAddon align="inline-end" className="hidden sm:flex">
                <InputGroupButton
                  size="xs"
                  className="rounded-full border border-border/70 px-2 text-xs text-muted-foreground"
                  onClick={() => setCommandOpen(true)}
                  aria-label="Mở bảng tìm nhanh"
                >
                  ⌘K
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </form>

          {/* Instant Autocomplete Dropdown */}
          {suggestOpen ? (
            <div className="absolute top-full right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-surface border border-border bg-popover p-2 shadow-(--shadow-floating)">
              {draft.trim().length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    addRecentSearch(draft)
                    setSuggestOpen(false)
                    goToUnifiedSearch(draft)
                  }}
                  className="h-auto w-full justify-start gap-2 rounded-control px-2.5 py-2 text-left text-sm font-medium text-primary"
                >
                  <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Tìm tất cả (Địa điểm, Bài đăng, Người dùng) cho “{draft.trim()}”
                  </span>
                </Button>
              ) : null}

              {recentSearches && recentSearches.length > 0 ? (
                <div className="mt-1">
                  <p className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                    Tìm kiếm gần đây
                  </p>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-1.5">
                    {recentSearches.slice(0, 5).map((term) => (
                      <Button
                        key={term}
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          addRecentSearch(term)
                          setSuggestOpen(false)
                          submit(term)
                        }}
                        className="h-7 gap-1 rounded-full px-2.5 text-xs font-normal"
                      >
                        <ClockIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                        {term}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-1">
                <p className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                  Gợi ý nhanh tại Đà Nẵng
                </p>
                <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                  {QUICK_SEARCH_SUGGESTIONS.map((term) => (
                    <Button
                      key={term}
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        addRecentSearch(term)
                        setSuggestOpen(false)
                        submit(term)
                      }}
                      className="h-7 rounded-full px-2.5 text-xs font-medium"
                    >
                      {term}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <MessagesNavButton />
          <NotificationBellButton />
          <UserMenu />
        </div>
      </div>

      <CommandDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        title="Tìm nhanh trên Rendez"
        description="Tìm món ăn đặc sản Đà Nẵng hoặc chuyển nhanh tới trang chức năng."
      >
        <CommandInput placeholder="Gõ tên món ăn, quán hoặc trang muốn mở…" />
        <CommandList>
          <CommandEmpty>Không tìm thấy gợi ý phù hợp.</CommandEmpty>
          {recentSearches && recentSearches.length > 0 ? (
            <>
              <CommandGroup heading="Tìm kiếm gần đây">
                {recentSearches.map((term) => (
                  <CommandItem
                    key={`recent-${term}`}
                    value={`recent-${term}`}
                    onSelect={() => {
                      setCommandOpen(false)
                      addRecentSearch(term)
                      submit(term)
                    }}
                  >
                    <ClockIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span>{term}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          ) : null}
          <CommandGroup heading="Địa danh & Khu vực nổi bật">
            {["Cầu Rồng", "Bãi biển Mỹ Khê", "Cầu Sông Hàn", "Chợ Hàn", "Chợ Cồn", "Sơn Trà"].map(
              (landmark) => (
                <CommandItem
                  key={`landmark-${landmark}`}
                  value={`landmark-${landmark}`}
                  onSelect={() => {
                    setCommandOpen(false)
                    const nextTerm = `Gần ${landmark}`
                    addRecentSearch(nextTerm)
                    submit(nextTerm)
                  }}
                >
                  <MapPinIcon className="size-4 text-primary" aria-hidden="true" />
                  <span>Gần {landmark}</span>
                </CommandItem>
              ),
            )}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Món ngon Đà Nẵng">
            {QUICK_SEARCH_SUGGESTIONS.map((term) => (
              <CommandItem
                key={term}
                value={term}
                onSelect={() => {
                  setCommandOpen(false)
                  setDraft(term)
                  addRecentSearch(term)
                  const targetPath = isFilterPage ? location.pathname : "/discover"
                  void navigate(`${targetPath}?q=${encodeURIComponent(term)}`)
                }}
              >
                <SearchIcon className="size-4 text-primary" aria-hidden="true" />
                <span>Tìm “{term}”</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Điều hướng nhanh">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <CommandItem
                  key={item.to}
                  value={item.label}
                  onSelect={() => {
                    setCommandOpen(false)
                    void navigate(item.to)
                  }}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </CommandItem>
              )
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </header>
  )
}
