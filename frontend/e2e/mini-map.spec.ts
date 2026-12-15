import { expect, test } from "@playwright/test"

test("mini-map chỉ mount khi cuộn tới", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 })
  await page.goto("/discover/banh-xeo-ba-duong")
  await page.waitForLoadState("networkidle")

  const miniMapFrame = page.locator(".place-mini-map-frame")
  await expect(miniMapFrame).toBeAttached()
  await expect(miniMapFrame.locator(".leaflet-container")).toHaveCount(0)

  await miniMapFrame.scrollIntoViewIfNeeded()
  await expect(miniMapFrame.locator(".leaflet-container")).toBeVisible({ timeout: 10_000 })
})
