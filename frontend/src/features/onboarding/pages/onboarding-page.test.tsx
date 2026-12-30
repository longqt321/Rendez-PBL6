import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter, RouterProvider } from "react-router"
import { NuqsAdapter } from "nuqs/adapters/react-router/v8"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createTestQueryClient } from "@/test/query-test-utils"
import type { UserProfile } from "@/features/profile/types/profile"
import { OnboardingPage } from "./onboarding-page"

const mockUseMe = vi.fn<() => { data: UserProfile | undefined }>()
const mockCompleteOnboarding = vi.fn<(input: unknown) => Promise<void>>()

vi.mock("@/features/profile/hooks/use-me", () => ({
  meQueryKey: ["me"] as const,
  useMe: () => mockUseMe(),
}))

vi.mock("../api/complete-onboarding", () => ({
  completeOnboarding: (input: unknown): Promise<void> => mockCompleteOnboarding(input),
}))

function buildMe(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "u-new",
    name: "Người Mới",
    handle: "nguoimoi",
    initials: "NM",
    bio: "",
    location: "Đà Nẵng",
    avatarUrl: null,
    coverUrl: null,
    joinedAt: "2026-12-01T00:00:00+07:00",
    postCount: 0,
    followerCount: 0,
    followingCount: 0,
    followedByMe: false,
    isMe: true,
    privateProfile: false,
    onboardingCompleted: false,
    ...overrides,
  }
}

function renderPage(initialEntry = "/onboarding?next=%2Fsaved") {
  window.history.replaceState({}, "", initialEntry)
  const client = createTestQueryClient()
  const router = createMemoryRouter(
    [
      { path: "/onboarding", element: <OnboardingPage /> },
      { path: "/saved", element: <div>Trang đã lưu</div> },
      { path: "/discover", element: <div>Trang khám phá</div> },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <QueryClientProvider client={client}>
      <NuqsAdapter>
        <RouterProvider router={router} />
      </NuqsAdapter>
    </QueryClientProvider>,
  )
}

describe("OnboardingPage", () => {
  beforeEach(() => {
    mockUseMe.mockReset()
    mockCompleteOnboarding.mockReset()
    mockUseMe.mockReturnValue({ data: buildMe() })
  })

  it("đã hoàn tất onboarding thì chuyển hướng về next an toàn hoặc /discover", () => {
    mockUseMe.mockReturnValue({ data: buildMe({ onboardingCompleted: true }) })
    renderPage("/onboarding?next=%2Fsaved")
    expect(screen.getByText("Trang đã lưu")).toBeInTheDocument()
  })

  it("đã hoàn tất onboarding bỏ qua next không an toàn", () => {
    mockUseMe.mockReturnValue({ data: buildMe({ onboardingCompleted: true }) })
    renderPage("/onboarding?next=https%3A%2F%2Fevil.example.com")
    expect(screen.getByText("Trang khám phá")).toBeInTheDocument()
  })

  it("validate từng bước, cho quay lại, gửi đúng payload và điều hướng tới next", async () => {
    const user = userEvent.setup()
    mockCompleteOnboarding.mockResolvedValue(undefined)
    renderPage()

    expect(screen.queryByRole("button", { name: /Bỏ qua|Đóng/u })).toBeNull()

    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))
    expect(screen.getByText("Chọn ít nhất 3 sở thích")).toBeInTheDocument()
    expect(screen.getByText("Chọn mức giá mong muốn")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Cà phê & Làm việc" }))
    await user.click(screen.getByRole("button", { name: "Tiệm bánh" }))
    await user.click(screen.getByRole("button", { name: "Bar & Chill tối" }))
    await user.click(screen.getByRole("radio", { name: "Vừa phải (100–200k)" }))
    await user.click(screen.getByRole("button", { name: "Hải Châu" }))
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))

    expect(
      screen.getByRole("heading", { level: 1, name: "Nhu cầu và thời gian" }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))
    expect(screen.getByText("Chọn ít nhất 1 nhu cầu")).toBeInTheDocument()
    expect(screen.getByText("Chọn ít nhất 1 khung giờ")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Hẹn hò" }))
    await user.click(screen.getByRole("button", { name: "Tối" }))
    await user.click(screen.getByRole("button", { name: "Yên tĩnh" }))
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))

    expect(screen.getByRole("heading", { level: 1, name: "Đi cùng ai?" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Quay lại" }))
    expect(
      screen.getByRole("heading", { level: 1, name: "Nhu cầu và thời gian" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Tối" })).toHaveAttribute("aria-pressed", "true")
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))

    await user.click(screen.getByRole("button", { name: "Hoàn tất" }))
    expect(screen.getByText("Chọn ít nhất 1 nhóm người đi cùng")).toBeInTheDocument()
    expect(mockCompleteOnboarding).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Bạn thân" }))
    await user.click(screen.getByRole("button", { name: "Hoàn tất" }))

    await waitFor(() =>
      expect(mockCompleteOnboarding).toHaveBeenCalledWith({
        vibes: ["cafe", "bakery", "bar"],
        priceLevel: 2,
        districts: ["Hải Châu"],
        needs: ["date"],
        timeSlots: ["evening"],
        amenities: ["quiet"],
        companions: ["close_friends"],
      }),
    )
    expect(await screen.findByText("Trang đã lưu")).toBeInTheDocument()
  })

  it("hiển thị lỗi và cho thử lại khi gọi hoàn tất thất bại", async () => {
    const user = userEvent.setup()
    mockCompleteOnboarding
      .mockRejectedValueOnce(new Error("Mất kết nối"))
      .mockResolvedValueOnce(undefined)
    renderPage()

    await user.click(screen.getByRole("button", { name: "Cà phê & Làm việc" }))
    await user.click(screen.getByRole("button", { name: "Tiệm bánh" }))
    await user.click(screen.getByRole("button", { name: "Bar & Chill tối" }))
    await user.click(screen.getByRole("radio", { name: "Bình dân (<100k)" }))
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))
    await user.click(screen.getByRole("button", { name: "Hẹn hò" }))
    await user.click(screen.getByRole("button", { name: "Sáng" }))
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))
    await user.click(screen.getByRole("button", { name: "Một mình" }))
    await user.click(screen.getByRole("button", { name: "Hoàn tất" }))

    expect(await screen.findByText("Không thể hoàn tất thiết lập")).toBeInTheDocument()
    expect(screen.getAllByText("Mất kết nối").length).toBeGreaterThan(0)

    await user.click(screen.getByRole("button", { name: "Thử lại" }))
    expect(await screen.findByText("Trang đã lưu")).toBeInTheDocument()
    expect(mockCompleteOnboarding).toHaveBeenCalledTimes(2)
  })
})
