import { QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { createTestQueryClient } from "@/test/query-test-utils"
import type { UserProfile } from "@/features/profile/types/profile"
import type { TasteResponse, UpdateTasteInput } from "@/features/taste/types/taste"
import { OnboardingBanner } from "./onboarding-banner"

const mockUseMe = vi.fn<() => { data: UserProfile | undefined; isPending: boolean }>()
const mockUpdateTaste = vi.fn<(input: UpdateTasteInput) => Promise<TasteResponse>>()

vi.mock("@/features/profile/hooks/use-me", () => ({
  meQueryKey: ["me"] as const,
  useMe: () => mockUseMe(),
}))

vi.mock("@/features/taste/api/update-taste", () => ({
  updateTaste: (input: UpdateTasteInput): Promise<TasteResponse> => mockUpdateTaste(input),
}))

function buildMe(overrides?: Partial<UserProfile>): UserProfile {
  return {
    id: "u-me",
    name: "Minh Anh",
    handle: "minhanh.eats",
    initials: "MA",
    bio: "",
    location: "Đà Nẵng",
    avatarUrl: null,
    coverUrl: null,
    joinedAt: "2025-03-14T00:00:00+07:00",
    postCount: 0,
    followerCount: 0,
    followingCount: 0,
    followedByMe: false,
    isMe: true,
    privateProfile: false,
    taste: { vibes: [], priceLevel: null, districts: [], updatedAt: null },
    ...overrides,
  }
}

function renderBanner() {
  const client = createTestQueryClient()
  return render(
    <QueryClientProvider client={client}>
      <OnboardingBanner />
    </QueryClientProvider>,
  )
}

describe("OnboardingBanner", () => {
  beforeEach(() => {
    window.localStorage.clear()
    mockUseMe.mockReset()
    mockUpdateTaste.mockReset()
  })

  it("prefill từ me.taste và lưu server qua PUT /me/taste khi hoàn tất", async () => {
    const user = userEvent.setup()
    mockUseMe.mockReturnValue({
      data: buildMe({
        taste: {
          vibes: ["cafe"],
          priceLevel: 2,
          districts: ["Sơn Trà"],
          updatedAt: "2026-12-20T00:00:00.000Z",
        },
      }),
      isPending: false,
    })
    mockUpdateTaste.mockResolvedValue({
      taste: {
        vibes: ["cafe"],
        priceLevel: 2,
        districts: ["Sơn Trà"],
        updatedAt: "2026-12-21T00:00:00.000Z",
      },
    })

    renderBanner()
    expect(screen.getByRole("button", { name: "Cà phê & Làm việc" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))
    expect(screen.getByRole("button", { name: "Vừa phải (100–200k)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    await user.click(screen.getByRole("button", { name: "Bỏ qua bước này" }))
    expect(screen.getByRole("button", { name: "Sơn Trà" })).toHaveAttribute("aria-pressed", "true")
    await user.click(screen.getByRole("button", { name: "Hoàn tất" }))

    await waitFor(() =>
      expect(mockUpdateTaste).toHaveBeenCalledWith({
        vibes: ["cafe"],
        priceLevel: 2,
        districts: ["Sơn Trà"],
      }),
    )
    expect(window.localStorage.getItem("rendez_onboarding_done:u-me")).toBe("1")
    expect(screen.queryByRole("region", { name: "Cá nhân hoá gợi ý nhanh" })).toBeNull()
  })

  it("lỗi mạng khi lưu gu vẫn đóng banner và fallback localStorage", async () => {
    const user = userEvent.setup()
    mockUseMe.mockReturnValue({ data: buildMe(), isPending: false })
    mockUpdateTaste.mockRejectedValue(new Error("offline"))

    renderBanner()
    await user.click(screen.getByRole("button", { name: "Tiếp theo" }))
    await user.click(screen.getByRole("button", { name: "Bình dân (<100k)" }))
    await user.click(screen.getByRole("button", { name: "Hải Châu" }))
    await user.click(screen.getByRole("button", { name: "Hoàn tất" }))

    await waitFor(() =>
      expect(mockUpdateTaste).toHaveBeenCalledWith({
        vibes: [],
        priceLevel: 1,
        districts: ["Hải Châu"],
      }),
    )
    await waitFor(() =>
      expect(window.localStorage.getItem("rendez_taste_local:u-me")).toContain('"Hải Châu"'),
    )
    expect(screen.queryByRole("region", { name: "Cá nhân hoá gợi ý nhanh" })).toBeNull()
  })

  it("khách không có me thì không hiển thị banner", () => {
    mockUseMe.mockReturnValue({ data: undefined, isPending: false })
    const { container } = renderBanner()
    expect(container).toBeEmptyDOMElement()
  })

  it("bỏ qua vẫn đặt cờ local và không gọi API", async () => {
    const user = userEvent.setup()
    mockUseMe.mockReturnValue({ data: buildMe(), isPending: false })
    renderBanner()
    await act(async () => {
      await user.click(screen.getByRole("button", { name: "Bỏ qua chọn gu" }))
    })
    expect(window.localStorage.getItem("rendez_onboarding_done:u-me")).toBe("1")
    expect(mockUpdateTaste).not.toHaveBeenCalled()
  })
})
