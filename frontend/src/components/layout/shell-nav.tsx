import { CompassIcon } from "lucide-react"
import { Link, NavLink, useLocation } from "react-router"
import { MotionPill } from "@/components/shared/motion-primitives"
import { Badge } from "@/components/ui/badge"
import { useUnreadMessagesCount } from "@/features/messages/hooks/use-messages"
import { useMe } from "@/features/profile/hooks/use-me"
import { cn } from "@/lib/utils"
import { FILTER_SHARED_PATHS, MOBILE_NAV_ITEMS, type NavItem } from "./nav-items"

export function Brand() {
  return (
    <Link to="/discover" className="group flex items-center gap-2.5 outline-none">
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-control bg-primary text-primary-foreground shadow-(--shadow-soft)"
      >
        <CompassIcon className="size-4.5" />
      </span>
      <span className="flex flex-col">
        <span className="font-display text-lg leading-none font-bold tracking-tight text-foreground">
          Rendez
        </span>
        <span className="text-xs leading-tight font-medium text-muted-foreground">
          Đà Nẵng Guide
        </span>
      </span>
    </Link>
  )
}

function useNavTarget() {
  const location = useLocation()
  const carrySearch = FILTER_SHARED_PATHS.includes(location.pathname) ? location.search : ""
  return (item: NavItem) => (item.sharesFilters ? item.to + carrySearch : item.to)
}

export function BottomNav() {
  const { data: me } = useMe()
  const unreadMessages = useUnreadMessagesCount(Boolean(me))
  const navTarget = useNavTarget()

  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.to} className="min-w-0 flex-1">
              <NavLink
                to={navTarget(item)}
                className={({ isActive }) =>
                  cn(
                    "relative flex min-w-0 flex-col items-center gap-1 px-1 py-2.5 text-xs font-medium transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="relative">
                      <Icon className="size-5" aria-hidden="true" />
                      {item.to === "/messages" && unreadMessages > 0 ? (
                        <Badge
                          variant="destructive"
                          aria-hidden="true"
                          className="absolute -top-1.5 -right-2.5 h-4 min-w-4 px-1 text-xs font-bold tabular-nums ring-2 ring-background"
                        >
                          {unreadMessages > 99 ? "99+" : unreadMessages}
                        </Badge>
                      ) : null}
                    </span>
                    <span className="max-w-full truncate">{item.label}</span>
                    {isActive ? (
                      <MotionPill
                        layoutId="mobile-nav-pill"
                        className="inset-x-3 top-0 bottom-auto h-0.5 rounded-full"
                      />
                    ) : null}
                  </>
                )}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
