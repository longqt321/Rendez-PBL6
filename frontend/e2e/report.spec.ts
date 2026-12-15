import { expect, test } from "@playwright/test"

test("gửi báo cáo quán đã đóng cửa", async ({ page }) => {
  await page.goto("/discover/banh-xeo-ba-duong")

  await page.getByRole("button", { name: "Báo cáo" }).click()
  await expect(page.getByRole("dialog")).toBeVisible()

  await page.getByRole("radio", { name: /Quán đã đóng cửa/u }).click()
  await page.getByRole("button", { name: /Gửi báo cáo/u }).click()

  await expect(page.getByRole("dialog")).not.toBeVisible()

  await expect(page.locator("[data-sonner-toast]")).toContainText("Đã gửi báo cáo")
})
