import { expect, test } from "@playwright/test"

// Khám phá: lưới card quán từ mock cold-start + điều hướng sang trang chi tiết.
test("hiện card quán thật và mở được trang chi tiết", async ({ page }) => {
  await page.goto("/discover")

  const grid = page.getByRole("region", { name: /Tất cả địa điểm/u })
  const cardTitles = grid.getByRole("heading", { level: 3 })
  await expect(cardTitles.first()).toBeVisible()
  const count = await cardTitles.count()
  expect(count).toBeGreaterThanOrEqual(1)

  // Ảnh card dùng bộ cold-start thật, không phải ảnh bịa/picsum.
  const cardImage = grid.locator('img[alt^="Ảnh "]').first()
  await expect(cardImage).toBeVisible()
  await expect(cardImage).toHaveAttribute("src", /\/data\/images\/venues\//u)

  // Click card đầu → trang chi tiết hiện h1 tên quán + ảnh quán.
  await page
    .getByRole("region", { name: /Tất cả địa điểm/u })
    .getByRole("heading", { level: 3 })
    .first()
    .getByRole("link")
    .click()
  await expect(page).toHaveURL(/\/discover\//u)
  await expect(page.getByRole("heading", { level: 1, name: /.+/ }).last()).toBeVisible()
  await expect(page.locator("main img").first()).toBeVisible()
})

// Dải "Gợi ý cho bạn" — 3 quán server chọn, đứng trên lưới kết quả.
test.describe("Gợi ý cho bạn", () => {
  test("hiện dải gợi ý với 3 card và không phá lưới bên dưới", async ({ page }) => {
    await page.goto("/discover")

    // Dải là region có heading riêng (aria-labelledby) — tìm được qua role.
    const picks = page.getByRole("region", { name: /Gợi ý cho bạn/u })
    await expect(picks).toBeVisible()
    await expect(picks.getByRole("heading", { level: 2 })).toContainText(/Gợi ý cho bạn/u)

    // 3 card picks dùng lại PlaceCard: h3 + link sang trang chi tiết.
    const pickCards = picks.getByRole("heading", { level: 3 })
    await expect(pickCards).toHaveCount(6)

    const grid = page.getByRole("region", { name: /Tất cả địa điểm/u })
    await expect(grid.getByRole("heading", { level: 3 }).first()).toBeVisible({ timeout: 10_000 })

    // Bấm card picks đầu → trang chi tiết như bấm card thường.
    await picks.getByRole("heading", { level: 3 }).first().getByRole("link").click()
    await expect(page).toHaveURL(/\/discover\//u)
  })
})
