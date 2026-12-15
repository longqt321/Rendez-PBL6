import { expect, test } from "@playwright/test"

test("cold load /discover: ảnh card là .webp và tổng transfer ảnh < 1,5 MB", async ({ page }) => {
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(2000)
  })
  await page.goto("/discover")

  await expect(page.locator('img[alt^="Ảnh "]').first()).toBeVisible()

  await page.mouse.wheel(0, 1200)
  await page.waitForLoadState("networkidle")

  const images = await page.evaluate(() => {
    const entries = performance.getEntriesByType("resource") as PerformanceResourceTiming[]
    const imgs = entries.filter((entry) => entry.initiatorType === "img")
    return {
      totalBytes: imgs.reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
      urls: imgs.map((entry) => entry.name),
    }
  })

  expect(images.urls.length).toBeGreaterThan(0)
  for (const url of images.urls) {
    expect(url).toMatch(/-(400|800)\.webp$/u)
  }

  expect(images.totalBytes).toBeLessThan(1.5 * 1024 * 1024)

  const srcset = await page.locator('img[alt^="Ảnh "]').first().getAttribute("srcset")
  expect(srcset?.split(",").length ?? 0).toBeGreaterThanOrEqual(2)
})
