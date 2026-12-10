import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import type { Place } from "../types/place"
import { PlaceCard } from "./place-card"

const BASE_PLACE: Place = {
  id: "ca-phe-pho",
  name: "Cà Phê Phố",
  address: "12 Trần Phú, Hải Châu",
  city: "Đà Nẵng",
  category: "cafe",
  tags: ["yên tĩnh", "cà phê"],
  positiveRatio: 90,
  reviewCount: 15,
  priceLevel: 1,
  imageHeight: 300,
  publishedAt: "2026-11-10T08:00:00+07:00",
}

describe("PlaceCard", () => {
  it("hiển thị tên, địa chỉ và thẻ của địa điểm", () => {
    render(
      <MemoryRouter>
        <PlaceCard place={BASE_PLACE} />
      </MemoryRouter>,
    )

    expect(screen.getByRole("link", { name: "Cà Phê Phố" })).toBeInTheDocument()
    expect(screen.getByText("12 Trần Phú, Hải Châu")).toBeInTheDocument()
    expect(screen.getByText("#yên tĩnh")).toBeInTheDocument()
  })
})
