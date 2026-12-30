import { Suspense, useEffect, useRef } from "react"
import { Link, Navigate, Outlet, ScrollRestoration, useLocation } from "react-router"
import { PageLoading } from "@/components/shared/page-loading"
import { useNotificationStream } from "@/features/notification/hooks/use-notification-stream"
import { useMe } from "@/features/profile/hooks/use-me"
import { AppFooter } from "./app-footer"
import { BottomNav } from "./shell-nav"
import { TopBar } from "./top-bar"

const PAGE_TITLES: [RegExp, string][] = [
  [/^\/discover\/[^/]+$/, "Địa điểm"],
  [/^\/post\/[^/]+$/, "Bài đăng"],
  [/^\/collections\/[^/]+$/, "Bộ sưu tập"],
  [/^\/rooms\/[^/]+$/, "Phòng lọc nhóm"],
  [/^\/rooms$/, "Phòng nhóm"],
  [/^\/u\/[^/]+$/, "Hồ sơ"],
  [/^\/discover$/, "Khám phá"],
  [/^\/map$/, "Bản đồ"],
  [/^\/social$/, "Cộng đồng"],
  [/^\/notification$/, "Thông báo"],
  [/^\/search$/, "Tìm kiếm"],
  [/^\/saved$/, "Đã lưu"],
  [/^\/profile$/, "Trang cá nhân"],
  [/^\/settings$/, "Cài đặt"],
  [/^.*$/, "Không tìm thấy trang"],
]

function titleForPath(pathname: string): string | undefined {
  const match = PAGE_TITLES.find(([pattern]) => pattern.test(pathname))
  return match?.[1]
}

function useDocumentTitle(pathname: string) {
  useEffect(() => {
    const title = titleForPath(pathname)
    if (title) document.title = `${title} · Rendez`
  }, [pathname])
}

function useFocusMainOnNavigate(pathname: string, mainRef: React.RefObject<HTMLElement | null>) {
  const isFirstRender = useRef(true)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    mainRef.current?.focus()
  }, [pathname, mainRef])
}

interface AppShellProps {
  children?: React.ReactNode
}

export function AppShell({ children }: Readonly<AppShellProps>) {
  const location = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const { data: me } = useMe()
  useDocumentTitle(location.pathname)
  useFocusMainOnNavigate(location.pathname, mainRef)
  useNotificationStream()

  const showFooter = location.pathname !== "/map"

  if (me?.onboardingCompleted === false) {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/onboarding?next=${encodeURIComponent(next)}`} replace />
  }

  const previewParam = new URLSearchParams(location.search).get("preview") === "1"
  const isStaff = me?.role === "admin" || me?.role === "moderator"
  if (isStaff && !previewParam) {
    return <Navigate to="/admin" replace />
  }

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Bỏ qua tới nội dung
      </a>
      {isStaff && previewParam ? (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-star/50 bg-star/15 px-3 py-1.5 text-xs">
          <span>
            Đang xem trước giao diện người dùng: một số thao tác ghi có thể bị từ chối hoặc không
            được lưu.
          </span>
          <Link to="/admin" className="font-semibold underline underline-offset-2">
            Quay lại Cổng quản trị
          </Link>
        </div>
      ) : null}
      <div className="flex min-h-dvh flex-col">
        <TopBar />
        <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 pb-20 outline-none lg:pb-0">
          {children ?? (
            <Suspense fallback={<PageLoading />}>
              <Outlet />
            </Suspense>
          )}
        </main>
        {showFooter ? <AppFooter /> : null}
      </div>
      <BottomNav />
      <ScrollRestoration getKey={(location) => location.pathname} />
    </div>
  )
}
