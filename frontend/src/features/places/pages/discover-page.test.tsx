import { parseNaturalFilterQuery } from "@rendez/schema"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { DiscoverView } from "../hooks/use-discover-view"
import { DiscoverPage } from "./discover-page"

const mockUseDiscoverView = vi.fn<() => DiscoverView>()

vi.mock("../hooks/use-discover-view", () => ({
  useDiscoverView: () => mockUseDiscoverView(),
}))

vi.mock("../components/discover-toolbar", () => ({
  DiscoverToolbar: () => <div data-testid="discover-toolbar" />,
}))

vi.mock("../components/daily-picks-section", () => ({
  DailyPicksSection: () => <section data-testid="daily-picks-section">Gợi ý hôm nay</section>,
}))

vi.mock("../components/recommended-section", () => ({
  RecommendedSection: () => <section data-testid="recommended-section">Gợi ý cho bạn</section>,
}))

vi.mock("../components/recently-viewed-section", () => ({
  RecentlyViewedSection: () => <section data-testid="recently-viewed-section">Bạn vừa xem</section>,
}))

vi.mock("../components/place-card", () => ({
  PlaceCard: ({ place }: { place: { name: string } }) => <article>{place.name}</article>,
}))

vi.mock("@/hooks/use-infinite-scroll", () => ({
  useInfiniteScroll: () => vi.fn(),
}))

function buildMockView(overrides?: {
  query?: string
  activeFilterCount?: number
  sort?: "newest" | "rating" | "distance"
}): DiscoverView {
  const query = overrides?.query ?? ""
  const activeFilterCount = overrides?.activeFilterCount ?? (query.trim() ? 1 : 0)
  const sort = overrides?.sort ?? "newest"

  return {
    filters: {
      category: "all",
      district: "all",
      query,
      commitQueryNow: vi.fn(),
      parsedQuery: parseNaturalFilterQuery(query),
      removeParsedChip: vi.fn(),
      priceMax: "all",
      setPriceMax: vi.fn(),
      openNow: false,
      setOpenNow: vi.fn(),
      sort,
      setSort: vi.fn(),
      setCoords: vi.fn(),
      isNearbyActive: sort === "distance",
      setCategory: vi.fn(),
      setDistrict: vi.fn(),
      setIsNearbyActive: vi.fn(),
      resetAll: vi.fn(),
      activeFilterCount,
      toolbarFilterCount: activeFilterCount,
    },
    room: undefined,
    createRoom: vi.fn(),
    joinRoom: vi.fn(),
    leaveRoom: vi.fn(),
    removeRoomChip: vi.fn(),
    resetRoomFilter: vi.fn(),
    coordinates: null,
    locationSource: null,
    selectedSourceKey: null,
    selectLocationSource: vi.fn(),
    isLocating: false,
    locationError: null,
    locationGate: null,
    clearLocation: vi.fn(),
    requestLocation: vi.fn(),
    isPending: false,
    isUpdating: false,
    isError: false,
    refetch: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
    placesWithDistance: [
      {
        place: {
          id: "p1",
          name: "Mì Quảng Bà Mua",
          category: "restaurant",
          district: "Hải Châu",
        } as never,
      },
    ],
    sortedPlaces: [{ id: "p1", name: "Mì Quảng Bà Mua" } as never],
    meta: undefined,
    serverFilters: {
      category: "all",
      district: "all",
      query,
      priceMax: undefined,
      sort,
      coords: undefined,
    },
  }
}

describe("DiscoverPage — Ưu tiên kết quả khi search hoặc bật bộ lọc", () => {
  it("hiển thị đủ Gợi ý hôm nay, Gợi ý cho bạn, Bạn vừa xem khi không search/lọc", () => {
    mockUseDiscoverView.mockReturnValue(buildMockView())
    render(<DiscoverPage />)

    expect(screen.getByTestId("daily-picks-section")).toBeInTheDocument()
    expect(screen.getByTestId("recommended-section")).toBeInTheDocument()
    expect(screen.getByTestId("recently-viewed-section")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Tất cả địa điểm" })).toBeInTheDocument()
  })

  it("ẩn các khối gợi ý và hiển thị tiêu đề 'Kết quả tìm kiếm' khi có từ khoá search", () => {
    mockUseDiscoverView.mockReturnValue(buildMockView({ query: "Mì Quảng", activeFilterCount: 1 }))
    render(<DiscoverPage />)

    expect(screen.queryByTestId("daily-picks-section")).not.toBeInTheDocument()
    expect(screen.queryByTestId("recommended-section")).not.toBeInTheDocument()
    expect(screen.queryByTestId("recently-viewed-section")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Kết quả tìm kiếm" })).toBeInTheDocument()
    expect(screen.getByText("Mì Quảng Bà Mua")).toBeInTheDocument()
  })

  it("ẩn các khối gợi ý và hiển thị tiêu đề 'Địa điểm phù hợp' khi bật bộ lọc (danh mục/quận/sắp xếp)", () => {
    mockUseDiscoverView.mockReturnValue(
      buildMockView({ query: "", activeFilterCount: 1, sort: "newest" }),
    )
    render(<DiscoverPage />)

    expect(screen.queryByTestId("daily-picks-section")).not.toBeInTheDocument()
    expect(screen.queryByTestId("recommended-section")).not.toBeInTheDocument()
    expect(screen.queryByTestId("recently-viewed-section")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Địa điểm phù hợp" })).toBeInTheDocument()
  })

  it("ẩn các khối gợi ý khi đổi sắp xếp sang Đánh giá cao (sort=rating)", () => {
    mockUseDiscoverView.mockReturnValue(
      buildMockView({ query: "", activeFilterCount: 0, sort: "rating" }),
    )
    render(<DiscoverPage />)

    expect(screen.queryByTestId("daily-picks-section")).not.toBeInTheDocument()
    expect(screen.queryByTestId("recommended-section")).not.toBeInTheDocument()
    expect(screen.queryByTestId("recently-viewed-section")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Địa điểm phù hợp" })).toBeInTheDocument()
  })
})
