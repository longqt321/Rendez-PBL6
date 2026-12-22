import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { UpdateTasteInput } from "@/features/taste/types/taste"
import { TasteProfileCard } from "./taste-profile-card"

interface MutateOptions {
  onSuccess?: () => void
  onError?: (error: unknown) => void
}

const mutate = vi.fn<(input: UpdateTasteInput, options?: MutateOptions) => void>()

vi.mock("@/features/taste/hooks/use-update-taste", () => ({
  useUpdateTaste: () => ({ mutate, isPending: false }),
}))

describe("TasteProfileCard", () => {
  beforeEach(() => {
    mutate.mockReset()
  })

  it("prefill từ taste và gửi cấu hình mới khi bấm Lưu gu", async () => {
    const user = userEvent.setup()
    render(
      <TasteProfileCard
        taste={{
          vibes: ["cafe"],
          priceLevel: 1,
          districts: ["Hải Châu"],
          updatedAt: "2026-12-20T00:00:00.000Z",
        }}
      />,
    )

    expect(screen.getByRole("button", { name: "Cà phê & Làm việc" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    await user.click(screen.getByRole("button", { name: "Cà phê & Làm việc" }))
    await user.click(screen.getByRole("button", { name: "Bar & Chill tối" }))
    await user.click(screen.getByRole("button", { name: "Cao cấp (>200k)" }))
    await user.click(screen.getByRole("button", { name: "Hải Châu" }))
    await user.click(screen.getByRole("button", { name: "Sơn Trà" }))
    await user.click(screen.getByRole("button", { name: "Lưu gu" }))

    expect(mutate).toHaveBeenCalledTimes(1)
    const [input, options] = mutate.mock.calls[0] ?? []
    expect(input).toEqual({ vibes: ["bar"], priceLevel: 3, districts: ["Sơn Trà"] })
    expect(typeof options?.onSuccess).toBe("function")
    expect(typeof options?.onError).toBe("function")
  })

  it("hiển thị trạng thái chưa thiết lập và giới hạn tối đa 6 quận", async () => {
    const user = userEvent.setup()
    render(
      <TasteProfileCard
        taste={{
          vibes: [],
          priceLevel: null,
          districts: ["Hải Châu", "Hòa Cường", "Thanh Khê", "An Khê", "An Hải", "Sơn Trà"],
          updatedAt: null,
        }}
      />,
    )
    expect(screen.getByText("Bạn chưa thiết lập gu ăn uống.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ngũ Hành Sơn" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Hải Châu" }))
    expect(screen.getByRole("button", { name: "Ngũ Hành Sơn" })).not.toBeDisabled()
  })
})
