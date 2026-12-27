import { expect, test } from "./fixtures.js"

test.use({ viewport: { width: 390, height: 844 } })

async function waitDiscoverGrid(page: import("@playwright/test").Page) {
  const grid = page.getByRole("region", { name: /Tất cả địa điểm|Địa điểm phù hợp/u })
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await expect(grid.getByRole("heading", { level: 3 }).first()).toBeVisible({
        timeout: 10_000,
      })
      return grid
    } catch {
      const retry = page.getByRole("button", { name: "Thử lại" })
      if (await retry.isVisible().catch(() => false)) {
        await retry.click()
        continue
      }
    }
  }
  throw new Error("Không tải được lưới địa điểm ở mobile")
}

test("mobile: khám phá có điều hướng đáy và mở được bộ lọc", async ({ page }) => {
  await page.goto("/discover")
  await expect(page.getByRole("link", { name: "Khám phá" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Phòng" }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: /Xem trên bản đồ/u })).toBeVisible()
})

test("mobile: chi tiết quán có thanh hành động nhanh", async ({ page }) => {
  await page.goto("/discover")
  const grid = await waitDiscoverGrid(page)
  await grid.getByRole("heading", { level: 3 }).first().getByRole("link").click()
  await expect(page).toHaveURL(/\/discover\/[^/]+$/u)

  const actionBar = page.locator("div.fixed.bottom-16")
  await expect(actionBar.getByRole("button", { name: "Chỉ đường" })).toBeVisible()
  await expect(actionBar.getByRole("button", { name: "Lưu" })).toBeVisible()
  await expect(actionBar.getByRole("button", { name: "Check-in" })).toBeVisible()
})
