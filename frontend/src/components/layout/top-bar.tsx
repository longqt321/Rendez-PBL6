import { useEffect, useEffectEvent, useRef, useState } from "react"
import { formatDisallowedSearchWarning, sanitizeSearchQuery } from "@rendez/schema"
import { AlertCircleIcon, ClockIcon, CompassIcon, SearchIcon, XIcon } from "lucide-react"
import { Link, NavLink } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { useRooms } from "@/features/rooms/hooks/use-rooms"
import { useRecentSearches } from "@/features/search/hooks/use-recent-searches"
import { useSearchQuerySync } from "@/features/search/hooks/use-search-query-sync"
import { useIsDesktop } from "@/hooks/use-breakpoint"
import { useMobileGpsAutoSync } from "@/hooks/use-user-location"
import { cn } from "@/lib/utils"
import { PRIMARY_TOP_NAV_ITEMS } from "./nav-items"
import { Brand } from "./shell-nav"
import { NotificationBellButton, UserMenu } from "./top-bar-user-menu"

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
  const { draft, setDraft, submit, goToUnifiedSearch, clear, isFilterPage } = useSearchQuerySync()
  const { recentSearches, addRecentSearch } = useRecentSearches()
  const { activeCode, getRoom, ensureRoom } = useRooms()
  const activeRoom = activeCode ? getRoom(activeCode) : undefined
  useEffect(() => {
    if (activeCode) ensureRoom(activeCode)
  }, [activeCode, ensureRoom])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [activeOptionIndex, setActiveOptionIndex] = useState(-1)
  const [inputWarning, setInputWarning] = useState<string | null>(null)
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchBoxRef = useRef<HTMLDivElement>(null)
  const composingRef = useRef(false)

  function applySanitizedInput(rawValue: string) {
    const { value, removed, hadDisallowed } = sanitizeSearchQuery(rawValue, {
      preserveSpaces: true,
    })
    if (hadDisallowed) {
      setInputWarning(formatDisallowedSearchWarning(removed))
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current)
      warningTimerRef.current = setTimeout(() => setInputWarning(null), 4000)
    } else if (inputWarning) {
      setInputWarning(null)
    }
    setDraft(value)
  }

  const clearWarningTimerOnUnmount = useEffectEvent(() => {
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current)
      warningTimerRef.current = null
    }
  })
  useEffect(() => () => clearWarningTimerOnUnmount(), [])

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSuggestOpen(false)
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  const trimmedDraft = draft.trim()
  const allOptions: Array<{ id: string; label: string; run: () => void }> = []
  if (trimmedDraft) {
    allOptions.push({
      id: "search-suggestion-all",
      label: `Tìm tất cả cho “${trimmedDraft}”`,
      run: () => {
        addRecentSearch(trimmedDraft)
        setSuggestOpen(false)
        goToUnifiedSearch(trimmedDraft)
      },
    })
  }
  const recentOptions = (recentSearches ?? []).slice(0, 5).map((term) => ({
    id: `search-suggestion-recent-${term}`,
    label: term,
    run: () => {
      addRecentSearch(term)
      setSuggestOpen(false)
      submit(term)
    },
  }))
  allOptions.push(...recentOptions)
  const quickOptions = QUICK_SEARCH_SUGGESTIONS.map((term) => ({
    id: `search-suggestion-quick-${term}`,
    label: term,
    run: () => {
      addRecentSearch(term)
      setSuggestOpen(false)
      submit(term)
    },
  }))
  allOptions.push(...quickOptions)
  const activeOptionId =
    activeOptionIndex >= 0 && activeOptionIndex < allOptions.length
      ? allOptions[activeOptionIndex]?.id
      : undefined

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
                maxLength={100}
                role="combobox"
                aria-expanded={suggestOpen}
                aria-controls="global-search-suggestions"
                aria-autocomplete="list"
                aria-activedescendant={activeOptionId}
                aria-invalid={Boolean(inputWarning)}
                className="[&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
                onFocus={() => setSuggestOpen(true)}
                onCompositionStart={() => {
                  composingRef.current = true
                }}
                onCompositionEnd={(event) => {
                  composingRef.current = false
                  setActiveOptionIndex(-1)
                  applySanitizedInput(event.currentTarget.value)
                  setSuggestOpen(true)
                }}
                onChange={(event) => {
                  setActiveOptionIndex(-1)
                  if (
                    composingRef.current ||
                    (event.nativeEvent as InputEvent).isComposing === true
                  ) {
                    setDraft(event.target.value)
                    return
                  }
                  applySanitizedInput(event.target.value)
                  setSuggestOpen(true)
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.keyCode === 229) return
                  if (event.key === "Escape") {
                    setSuggestOpen(false)
                    setActiveOptionIndex(-1)
                    return
                  }
                  if (event.key === "ArrowDown") {
                    event.preventDefault()
                    setSuggestOpen(true)
                    if (allOptions.length > 0) {
                      setActiveOptionIndex((prev) => (prev + 1) % allOptions.length)
                    }
                    return
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault()
                    setSuggestOpen(true)
                    if (allOptions.length > 0) {
                      setActiveOptionIndex((prev) => (prev <= 0 ? allOptions.length - 1 : prev - 1))
                    }
                    return
                  }
                  if (event.key === "Enter") {
                    event.preventDefault()
                    const activeOption =
                      activeOptionIndex >= 0 ? allOptions[activeOptionIndex] : undefined
                    if (suggestOpen && activeOption) {
                      activeOption.run()
                      setActiveOptionIndex(-1)
                      return
                    }
                    setSuggestOpen(false)
                    setActiveOptionIndex(-1)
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
                      ? "Tìm quán, món ăn, khu vực, mức giá…"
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
            </InputGroup>
          </form>

          {inputWarning ? (
            <div
              role="alert"
              aria-live="polite"
              className="mt-1 flex items-center gap-1.5 rounded-control border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive shadow-xs"
            >
              <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{inputWarning}</span>
            </div>
          ) : null}

          {suggestOpen ? (
            <div
              id="global-search-suggestions"
              role="listbox"
              aria-label="Gợi ý tìm kiếm"
              className="absolute top-full right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-surface border border-border bg-popover p-2 shadow-(--shadow-floating)"
            >
              {trimmedDraft.length > 0 ? (
                <Button
                  type="button"
                  role="option"
                  id="search-suggestion-all"
                  aria-selected={activeOptionIndex === 0}
                  variant="ghost"
                  size="sm"
                  onMouseEnter={() => setActiveOptionIndex(0)}
                  onClick={() => allOptions[0]?.run()}
                  className="h-auto w-full justify-start gap-2 rounded-control px-2.5 py-2 text-left text-sm font-medium text-primary"
                >
                  <SearchIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Tìm tất cả (Địa điểm, Bài đăng, Người dùng) cho “{trimmedDraft}”
                  </span>
                </Button>
              ) : null}

              {recentSearches && recentSearches.length > 0 ? (
                <div className="mt-1">
                  <p className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                    Tìm kiếm gần đây
                  </p>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-1.5">
                    {recentOptions.map((option, index) => {
                      const optionIndex = index + (trimmedDraft ? 1 : 0)
                      return (
                        <Button
                          key={option.id}
                          type="button"
                          role="option"
                          id={option.id}
                          aria-selected={activeOptionIndex === optionIndex}
                          variant="outline"
                          size="xs"
                          onMouseEnter={() => setActiveOptionIndex(optionIndex)}
                          onClick={option.run}
                          className="h-7 gap-1 rounded-full px-2.5 text-xs font-normal aria-selected:border-primary aria-selected:bg-primary/10"
                        >
                          <ClockIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                          {option.label}
                        </Button>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              <div className="mt-1">
                <p className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                  Gợi ý nhanh tại Đà Nẵng
                </p>
                <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                  {quickOptions.map((option, index) => {
                    const optionIndex = index + (trimmedDraft ? 1 : 0) + recentOptions.length
                    return (
                      <Button
                        key={option.id}
                        type="button"
                        role="option"
                        id={option.id}
                        aria-selected={activeOptionIndex === optionIndex}
                        variant="secondary"
                        size="xs"
                        onMouseEnter={() => setActiveOptionIndex(optionIndex)}
                        onClick={option.run}
                        className="h-7 rounded-full px-2.5 text-xs font-medium aria-selected:bg-primary aria-selected:text-primary-foreground"
                      >
                        {option.label}
                      </Button>
                    )
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <NotificationBellButton />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
