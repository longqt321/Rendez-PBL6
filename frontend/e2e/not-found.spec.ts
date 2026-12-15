import { expect, test } from "@playwright/test"

test("hiện trang 404 và trạng thái không tìm thấy", async ({ page }) => {
  await page.goto("/route-khong-co")
  await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible()

  await page.goto("/discover/id-khong-ton-tai")
  await expect(
    page.getByRole("heading", { level: 1, name: "Không tìm thấy địa điểm" }),
  ).toBeVisible({ timeout: 15_000 })
})
