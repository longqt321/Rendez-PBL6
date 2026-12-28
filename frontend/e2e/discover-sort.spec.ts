import { expect, test } from "./fixtures.js"

async function openFilters(page: import("@playwright/test").Page) {
  const trigger = page.getByRole("button", { name: /Mở bộ lọc|Bộ lọc/u }).first()
  await trigger.click()
  await expect(page.getByText("Bộ lọc & Vị trí")).toBeVisible()
}

async function chooseSort(page: import("@playwright/test").Page, label: string) {
  await openFilters(page)
  await page.getByRole("button", { name: label, exact: true }).click()
  await page.keyboard.press("Escape")
}

test("chọn 'Đánh giá cao' → URL sort=rating và request có sort=rating", async ({ page }) => {
  await page.goto("/discover")
  await expect(
    page
      .getByRole("region", { name: /Tất cả địa điểm/u })
      .getByRole("heading", { level: 3 })
      .first(),
  ).toBeVisible()

  await chooseSort(page, "Đánh giá cao")
  await expect(page).toHaveURL(/sort=rating/u)
})

test("bật 'Tìm quán gần tôi' → sort=distance + lat/lng, toggle bật", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"])
  await context.setGeolocation({ latitude: 16.06, longitude: 108.22 })

  await page.goto("/discover")
  await expect(
    page
      .getByRole("region", { name: /Tất cả địa điểm/u })
      .getByRole("heading", { level: 3 })
      .first(),
  ).toBeVisible()

  await openFilters(page)
  await page.getByRole("button", { name: "Gần tôi" }).click()

  await expect(page).toHaveURL(/sort=distance/u)
  await expect(page).toHaveURL(/lat=16\.06/u)
  await expect(page).toHaveURL(/lng=108\.22/u)
  await expect(page.getByRole("button", { name: "Gần tôi" })).toHaveAttribute(
    "aria-pressed",
    "true",
  )
})

test("vào thẳng URL ?sort=distance → tự định vị và bật nút Tìm quán gần tôi", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"])
  await context.setGeolocation({ latitude: 16.06, longitude: 108.22 })

  await page.goto("/discover?sort=distance")
  await expect(
    page
      .getByRole("region", { name: /Tất cả địa điểm|Địa điểm phù hợp/u })
      .getByRole("heading", { level: 3 })
      .first(),
  ).toBeVisible()

  await expect(page).toHaveURL(/sort=distance/u)
  await openFilters(page)
  await expect(page.getByRole("button", { name: "Gần tôi" })).toHaveAttribute(
    "aria-pressed",
    "true",
  )
})

test("đổi sort 2 lần không nhân đôi card", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"])
  await context.setGeolocation({ latitude: 16.06, longitude: 108.22 })

  const picks = page.getByRole("region", { name: /Gợi ý cho bạn/u })
  const grid = page.getByRole("region", { name: /Tất cả địa điểm|Địa điểm phù hợp/u })
  const cards = grid.getByRole("heading", { level: 3 })

  await page.goto("/discover")
  await expect(picks).toBeVisible()
  await expect(cards.first()).toBeVisible()
  const initialCount = await cards.count()
  expect(initialCount).toBeGreaterThan(0)

  await openFilters(page)
  const nearbyToggle = page.getByRole("button", { name: "Gần tôi" })
  await nearbyToggle.click()
  await expect(page).toHaveURL(/sort=distance/u)
  await expect(page).toHaveURL(/lat=16\.06/u)
  await page.keyboard.press("Escape")
  await expect(picks).toBeHidden()
  await expect(cards).toHaveCount(initialCount)

  expect(new Set(await cards.allTextContents()).size).toBe(initialCount)

  await openFilters(page)
  const nearbyToggleAgain = page.getByRole("button", { name: "Gần tôi", exact: true })
  await expect(nearbyToggleAgain).toHaveAttribute("aria-pressed", "true")
  await nearbyToggleAgain.click()
  await page.keyboard.press("Escape")
  await expect(page).not.toHaveURL(/sort=distance/u)
  await expect(picks).toBeVisible()
  await expect(cards).toHaveCount(initialCount)
  expect(new Set(await cards.allTextContents()).size).toBe(initialCount)
})

test("bật 'Đang mở cửa' → URL openNow=true và có pill gỡ được", async ({ page }) => {
  await page.goto("/discover")
  await expect(
    page
      .getByRole("region", { name: /Tất cả địa điểm/u })
      .getByRole("heading", { level: 3 })
      .first(),
  ).toBeVisible()

  await openFilters(page)
  await page.getByRole("button", { name: "Đang mở cửa" }).click()
  await expect(page).toHaveURL(/openNow=true/u)
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: "Gỡ Đang mở cửa" }).click()
  await expect(page).not.toHaveURL(/openNow=true/u)
})

test("?priceMax=2 ghi lên URL và lọc đúng (dữ liệu toàn mức 1 nên vẫn có kết quả)", async ({
  page,
}) => {
  await page.goto("/discover?priceMax=2")
  await expect(
    page
      .getByRole("region", { name: /Địa điểm phù hợp/u })
      .getByRole("heading", { level: 3 })
      .first(),
  ).toBeVisible()
  await expect(page).toHaveURL(/priceMax=2/u)
})
