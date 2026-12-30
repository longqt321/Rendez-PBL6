import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { NuqsAdapter } from "nuqs/adapters/react-router/v8"
import { createMemoryRouter, RouterProvider, useLocation } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ThemeProvider } from "@/app/providers/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppShell } from "./app-shell"

const testState = vi.hoisted(
  (): { role: "admin" | "moderator" | "user" | null; onboardingCompleted: boolean } => ({
    role: "user",
    onboardingCompleted: true,
  }),
)

vi.mock("@/features/profile/hooks/use-me", () => ({
  useMe: () => ({
    data: testState.role
      ? {
          id: "u-test",
          name: "Người dùng thử",
          handle: "tester",
          initials: "NT",
          bio: "",
          location: "Đà Nẵng",
          joinedAt: "2026-10-01T00:00:00Z",
          privateProfile: false,
          onboardingCompleted: testState.onboardingCompleted,
          followersCount: 0,
          followingCount: 0,
          postCount: 0,
          role: testState.role,
        }
      : undefined,
    isPending: false,
    isError: testState.role === null,
  }),
}))

vi.mock("@/features/notification/hooks/use-notifications", () => ({
  useUnreadNotificationCount: () => ({ data: 0 }),
  useNotifications: () => ({ notifications: [], isPending: false }),
}))

vi.mock("@/features/notification/hooks/use-mark-all-notifications-read", () => ({
  useMarkAllNotificationsRead: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock("@/features/notification/hooks/use-notification-stream", () => ({
  useNotificationStream: () => undefined,
}))

vi.mock("@/features/rooms/hooks/use-rooms", () => ({
  useRooms: () => ({ activeCode: null, getRoom: () => undefined }),
}))

vi.mock("@/features/auth/hooks/use-logout", () => ({
  useLogout: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock("@/hooks/use-user-location", () => ({
  useMobileGpsAutoSync: () => undefined,
}))

function LocationProbe() {
  const location = useLocation()
  return <div>{location.pathname + location.search}</div>
}

function renderShell(initialPath = "/discover") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      {
        path: "/admin",
        element: <div>Trang quản trị</div>,
      },
      {
        path: "/onboarding",
        element: <LocationProbe />,
      },
      {
        element: (
          <NuqsAdapter>
            <AppShell />
          </NuqsAdapter>
        ),
        children: [{ path: "/discover", element: <div>Nội dung khám phá</div> }],
      },
    ],
    { initialEntries: [initialPath] },
  )

  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

describe("AppShell role isolation", () => {
  beforeEach(() => {
    testState.role = "user"
    testState.onboardingCompleted = true
  })

  it("chuyển hướng tài khoản admin sang /admin thay vì mở giao diện người dùng", () => {
    testState.role = "admin"
    renderShell("/discover")

    expect(screen.getByText("Trang quản trị")).toBeInTheDocument()
    expect(screen.queryByText("Nội dung khám phá")).not.toBeInTheDocument()
  })

  it("chuyển hướng tài khoản moderator sang /admin thay vì mở giao diện người dùng", () => {
    testState.role = "moderator"
    renderShell("/discover")

    expect(screen.getByText("Trang quản trị")).toBeInTheDocument()
    expect(screen.queryByText("Nội dung khám phá")).not.toBeInTheDocument()
  })

  it("người dùng thường xem được giao diện công khai và không thấy liên kết quản trị", () => {
    testState.role = "user"
    renderShell("/discover")

    expect(screen.getByText("Nội dung khám phá")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /Quản trị/u })).not.toBeInTheDocument()
    expect(screen.queryByText(/Đang xem trang công khai/u)).not.toBeInTheDocument()
  })

  it("khách chưa đăng nhập vẫn xem được giao diện khám phá", () => {
    testState.role = null
    renderShell("/discover")

    expect(screen.getByText("Nội dung khám phá")).toBeInTheDocument()
  })

  it("người dùng chưa hoàn tất onboarding bị buộc sang /onboarding kèm next path", () => {
    testState.role = "user"
    testState.onboardingCompleted = false
    renderShell("/discover?sort=rating")

    expect(screen.queryByText("Nội dung khám phá")).not.toBeInTheDocument()
    expect(screen.getByText("/onboarding?next=%2Fdiscover%3Fsort%3Drating")).toBeInTheDocument()
  })

  it("người dùng đã hoàn tất onboarding xem bình thường", () => {
    testState.role = "user"
    testState.onboardingCompleted = true
    renderShell("/discover")

    expect(screen.getByText("Nội dung khám phá")).toBeInTheDocument()
  })
})
