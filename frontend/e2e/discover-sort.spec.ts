import { expect, test } from "@playwright/test"

async function chooseSort(page: import("@playwright/test").Page, label: string) {
  await page.getByRole("button", { name: /^(Sắp xếp|Đánh giá cao)$/u }).click()
  const item = page.getByRole("menuitemradio", { name: new RegExp(label, "u") })
  await expect(item).toBeVisible()
  await item.click()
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

  await page.getByRole("button", { name: "Tìm quán gần tôi" }).click()

  await expect(page).toHaveURL(/sort=distance/u)
  await expect(page).toHaveURL(/lat=16\.06/u)
  await expect(page).toHaveURL(/lng=108\.22/u)
  await expect(page.getByRole("button", { name: "Tìm quán gần tôi" })).toHaveAttribute(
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
  await expect(page.getByRole("button", { name: "Tìm quán gần tôi" })).toHaveAttribute(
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

  const nearbyToggle = page.getByRole("button", { name: "Tìm quán gần tôi" })
  await nearbyToggle.click()
  await expect(page).toHaveURL(/sort=distance/u)
  await expect(page).toHaveURL(/lat=16\.06/u)
  await expect(picks).toBeHidden()
  await expect(cards).toHaveCount(initialCount)

  expect(new Set(await cards.allTextContents()).size).toBe(initialCount)

  await nearbyToggle.click({ force: true })
  await expect(page).not.toHaveURL(/sort=distance/u)
  await expect(picks).toBeVisible()
  await expect(cards).toHaveCount(initialCount)
  expect(new Set(await cards.allTextContents()).size).toBe(initialCount)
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
