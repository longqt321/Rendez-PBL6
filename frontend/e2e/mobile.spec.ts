import { expect, test } from "./fixtures.js"

test.use({ viewport: { width: 390, height: 844 } })

test("mobile: khám phá có điều hướng đáy và mở được bộ lọc", async ({ page }) => {
  await page.goto("/discover")
  await expect(page.getByRole("link", { name: "Khám phá" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Phòng" }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: /Xem trên bản đồ/u })).toBeVisible()
})

test("mobile: chi tiết quán có thanh hành động nhanh", async ({ page }) => {
  await page.goto("/discover")
  await page.getByRole("heading", { level: 3 }).first().getByRole("link").click()
  await expect(page).toHaveURL(/\/discover\/[^/]+$/u)
  await expect(page.getByRole("button", { name: "Chỉ đường" }).last()).toBeVisible()
  await expect(page.getByRole("button", { name: "Lưu" }).last()).toBeVisible()
  await expect(page.getByRole("button", { name: "Check-in" }).last()).toBeVisible()
})
