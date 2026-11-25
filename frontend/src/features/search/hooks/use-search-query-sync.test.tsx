import { act, renderHook, waitFor } from "@testing-library/react"
import { NuqsAdapter } from "nuqs/adapters/react-router/v8"
import { MemoryRouter, useLocation } from "react-router"
import { describe, expect, it } from "vitest"
import type { ReactNode } from "react"
import { useDiscoverFilters } from "@/features/places/hooks/use-discover-filters"
import { useSearchQuerySync } from "./use-search-query-sync"

function renderSearchWithDiscover(initialUrl: string) {
  window.history.replaceState(null, "", initialUrl)
  return renderHook(
    () => ({
      sync: useSearchQuerySync(),
      filters: useDiscoverFilters(),
      location: useLocation(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[initialUrl]}>
          <NuqsAdapter>{children}</NuqsAdapter>
        </MemoryRouter>
      ),
    },
  )
}

describe("useSearchQuerySync + useDiscoverFilters (single source of truth)", () => {
  it("gõ từ khoá mới trên /discover không bao giờ bị nhảy ngược về query cũ", async () => {
    const { result } = renderSearchWithDiscover("/discover?q=" + encodeURIComponent("cà phê"))

    expect(result.current.sync.draft).toBe("cà phê")
    expect(result.current.filters.query).toBe("cà phê")

    act(() => {
      result.current.sync.setDraft("bún bò")
    })

    await waitFor(
      () => {
        expect(result.current.filters.query).toBe("bún bò")
      },
      { timeout: 1000 },
    )

    // Chờ thêm 1 nhịp debounce nữa để chắc chắn không có effect nào ghi đè ngược về "cà phê"
    await new Promise((resolve) => setTimeout(resolve, 350))
    expect(result.current.sync.draft).toBe("bún bò")
    expect(result.current.filters.query).toBe("bún bò")
    expect(new URLSearchParams(result.current.location.search).get("q")).toBe("bún bò")
  })

  it("submit(overrideTerm) cập nhật đồng bộ cả draft lẫn URL ngay lập tức", async () => {
    const { result } = renderSearchWithDiscover("/discover?q=cafe")

    act(() => {
      result.current.sync.submit("Mì Quảng")
    })

    await waitFor(() => {
      expect(result.current.filters.query).toBe("Mì Quảng")
    })
    expect(result.current.sync.draft).toBe("Mì Quảng")
  })

  it("resetAll từ useDiscoverFilters tự đồng bộ xoá draft trong TopBar", async () => {
    const { result } = renderSearchWithDiscover("/discover?q=pho")

    act(() => {
      result.current.filters.resetAll()
    })

    await waitFor(() => {
      expect(result.current.filters.query).toBe("")
      expect(result.current.sync.draft).toBe("")
    })
  })
})
