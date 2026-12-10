import { CompassIcon } from "lucide-react"
import { Link } from "react-router"

export function AppFooter() {
  return (
    <footer className="border-t border-border/60 bg-muted/20 pb-20 lg:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <div className="space-y-1">
          <Link
            to="/discover"
            className="inline-flex items-center gap-2 font-display text-sm font-bold text-foreground"
          >
            <CompassIcon className="size-4 text-primary" aria-hidden="true" />
            <span>Rendez · Đà Nẵng Guide</span>
          </Link>
          <p className="text-xs text-muted-foreground">
            Khám phá quán ăn, cà phê & chốt kèo nhóm tại 12 phường Đà Nẵng.
          </p>
        </div>

        <nav
          aria-label="Liên kết chân trang"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground"
        >
          <Link to="/discover" className="hover:text-foreground">
            Khám phá
          </Link>
          <Link to="/map" className="hover:text-foreground">
            Bản đồ
          </Link>
          <Link to="/social" className="hover:text-foreground">
            Cộng đồng
          </Link>
          <Link to="/rooms" className="hover:text-foreground">
            Phòng nhóm
          </Link>
          <Link to="/terms" className="hover:text-foreground">
            Điều khoản
          </Link>
          <Link to="/privacy" className="hover:text-foreground">
            Bảo mật
          </Link>
        </nav>
      </div>
    </footer>
  )
}
