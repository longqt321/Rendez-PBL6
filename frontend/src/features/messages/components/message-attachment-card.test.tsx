import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { MessageAttachmentCard } from "./message-attachment-card"

describe("MessageAttachmentCard", () => {
  it("dẫn link địa điểm tới /discover/:id thay vì /places/:id (tránh 404)", () => {
    render(
      <MemoryRouter>
        <MessageAttachmentCard
          isMine={false}
          attachment={{
            type: "place",
            id: "place-123",
            title: "Cà phê 43 Factory",
            subtitle: "Hải Châu",
            imageUrl: "/data/images/cafe-1.jpg",
          }}
        />
      </MemoryRouter>,
    )

    const link = screen.getByRole("link", { name: /Cà phê 43 Factory/i })
    expect(link).toHaveAttribute("href", "/discover/place-123")
    expect(screen.getByRole("img", { name: "Cà phê 43 Factory" })).toHaveAttribute(
      "src",
      "/data/images/cafe-1.jpg",
    )
  })

  it("dẫn link đúng cho bộ sưu tập và phòng nhóm", () => {
    render(
      <MemoryRouter>
        <MessageAttachmentCard
          isMine={true}
          attachment={{ type: "collection", id: "col-1", title: "Quán ngon cuối tuần" }}
        />
        <MessageAttachmentCard
          isMine={false}
          attachment={{ type: "room", id: "ABCD12", title: "Kèo trưa nay" }}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole("link", { name: /Quán ngon cuối tuần/i })).toHaveAttribute(
      "href",
      "/collections/col-1",
    )
    expect(screen.getByRole("link", { name: /Kèo trưa nay/i })).toHaveAttribute(
      "href",
      "/rooms/ABCD12",
    )
  })
})
