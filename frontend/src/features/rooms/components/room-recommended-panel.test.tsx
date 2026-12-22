import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"
import { createTestQueryClient } from "@/test/query-test-utils"
import type { Place } from "@/features/places/types/place"
import type { RoomRecommendedItem } from "../hooks/use-room-recommendations"
import type { Room } from "../types/room"
import { RoomRecommendedPanel } from "./room-recommended-panel"

vi.mock("@/features/places/hooks/use-discover-places", () => ({
  useDiscoverPlaces: () => ({ data: undefined, isFetching: false }),
}))

const PLACE: Place = {
  id: "p1",
  name: "Cà phê Bạch Đằng",
  address: "12 Bạch Đằng",
  city: "Đà Nẵng",
  district: "Hải Châu",
  category: "cafe",
  tags: [],
  positiveRatio: 90,
  reviewCount: 12,
  priceLevel: 2,
  imageHeight: 320,
  publishedAt: "2026-11-09T08:00:00+07:00",
}

const ROOM: Room = {
  id: "r1",
  code: "AB23CD",
  name: "Nhóm test",
  phase: "filtering",
  votingMode: "swipe_match",
  candidates: [],
  voteSummaries: [],
  votingProgress: { votedMemberIds: [], totalActiveMembers: 2, matchedCandidateIds: [] },
  members: [],
  proposals: [],
  filter: {
    categories: [],
    excludedCategories: [],
    districts: [],
    excludedDistricts: [],
    includeKeywords: [],
    excludeKeywords: [],
  },
  createdAt: new Date().toISOString(),
}

const ITEM: RoomRecommendedItem = {
  place: PLACE,
  candidateId: "c1",
  isPinned: false,
  voteCount: 1,
  votedByMe: false,
  matchCount: 2,
  totalPrefMembers: 2,
  excludedCount: 0,
  avgDistanceKm: 1.2,
  maxDistanceKm: 2.3,
  score: 1.03,
  reasons: ["Hợp gu cá nhân", "Cân bằng cả nhóm", "Hợp 2/2 người"],
  groupScore: 0.88,
  consensus: 82,
  minSatisfaction: 0.74,
  satisfactionByMember: [
    { memberId: "m1", displayName: "Lan Anh", score: 0.91, matchesCriteria: true },
    { memberId: "m2", displayName: "Hiếu", score: 0.74, matchesCriteria: false },
  ],
}

function renderPanel(groupInsight: Parameters<typeof RoomRecommendedPanel>[0]["groupInsight"]) {
  const client = createTestQueryClient()
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RoomRecommendedPanel
          room={ROOM}
          items={[ITEM]}
          groupInsight={groupInsight}
          isLoading={false}
          selectedPlaceId={null}
          isMember={false}
          pending={false}
          onSelectPlace={vi.fn()}
          onAddCandidate={vi.fn()}
          onQuickVote={vi.fn()}
          onQuickPick={vi.fn()}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe("RoomRecommendedPanel — GCE", () => {
  it("hiển thị consensus, strategy, summary và chip hài lòng từng thành viên", () => {
    renderPanel({
      consensus: 82,
      strategy: "aligned",
      memberCount: 2,
      signalCount: 2,
      summary: "Cả nhóm khá đồng gu, thử các quán điểm cao.",
    })

    expect(screen.getByText("Đồng thuận nhóm 82%")).toBeInTheDocument()
    expect(screen.getByText("Cả nhóm đồng gu")).toBeInTheDocument()
    expect(screen.getByText("Cả nhóm khá đồng gu, thử các quán điểm cao.")).toBeInTheDocument()
    expect(screen.getByRole("progressbar", { name: "Mức đồng thuận của nhóm" })).toHaveAttribute(
      "aria-valuenow",
      "82",
    )
    expect(screen.getByText("Phù hợp nhóm 88%")).toBeInTheDocument()
    expect(screen.getByLabelText("Lan Anh: 91%, hợp tiêu chí")).toBeInTheDocument()
    expect(screen.getByLabelText("Hiếu: 74%, chưa hợp tiêu chí")).toBeInTheDocument()
  })

  it("không vỡ khi thiếu groupInsight hoặc chưa có satisfactionByMember", () => {
    renderPanel(null)
    expect(screen.queryByText(/Đồng thuận nhóm/)).toBeNull()
    expect(screen.getByText("Cà phê Bạch Đằng")).toBeInTheDocument()
  })
})
