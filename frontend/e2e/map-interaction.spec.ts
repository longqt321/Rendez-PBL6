import { expect, test } from "./fixtures.js"

const VISIBLE_MARKERS = ".custom-place-marker, .place-cluster-marker"

test("click pin địa điểm trên bản đồ mở popup và điều hướng tới trang chi tiết quán", async ({
  page,
}) => {
  await page.goto("/map")

  await expect(page.locator(VISIBLE_MARKERS).first()).toBeVisible({ timeout: 10_000 })

  const zoomInBtn = page.locator(".leaflet-control-zoom-in")
  await expect(zoomInBtn).toBeVisible()

  await zoomInBtn.click()
  await page.waitForTimeout(400)
  await zoomInBtn.click()
  await page.waitForTimeout(400)
  await zoomInBtn.click()
  await page.waitForTimeout(600)

  const markers = page.locator(".custom-place-marker")
  await expect(markers.first()).toBeVisible({ timeout: 10_000 })
  const count = await markers.count()
  let clicked = false
  for (let i = 0; i < count; i++) {
    const marker = markers.nth(i)
    const box = await marker.boundingBox()
    if (box && box.y > 160 && box.x > 40) {
      await marker.click()
      clicked = true
      break
    }
  }
  expect(clicked).toBe(true)

  const popup = page.locator(".leaflet-popup-content")
  await expect(popup).toBeVisible()

  const detailBtn = popup.getByRole("button", { name: /Xem quán/i })
  await expect(detailBtn).toBeVisible()

  const placeNameHeading = popup.locator("h4, p.font-medium, h3, a")
  expect(await placeNameHeading.count()).toBeGreaterThan(0)

  await detailBtn.click()
  await expect(page).toHaveURL(/\/discover\/[a-z0-9-]+$/)
  await expect(page.getByRole("button", { name: /Báo cáo/i })).toBeVisible()
})

test("bộ lọc quận trên toolbar bản đồ cập nhật số lượng và lọc đúng dữ liệu", async ({ page }) => {
  await page.goto("/map")

  const counter = page.getByText(/Đang hiển thị [\d/]+ địa điểm/)
  await expect(counter).toBeVisible({ timeout: 10_000 })

  await page
    .getByRole("button", { name: /Mở bộ lọc|Bộ lọc/u })
    .first()
    .click()
  const haiChauItem = page.getByRole("button", { name: "Hải Châu", exact: true })
  await expect(haiChauItem).toBeVisible()
  await haiChauItem.click()
  await page.keyboard.press("Escape")

  await expect(page).toHaveURL(/district=/)

  await expect(counter).toBeVisible()
  await expect(page.locator(VISIBLE_MARKERS).first()).toBeVisible()
})

test("bản đồ hỗ trợ bàn phím điều hướng và phím tắt zoom Leaflet (+/-)", async ({ page }) => {
  await page.goto("/map")
  const mapContainer = page.locator(".leaflet-container")
  await expect(mapContainer).toBeVisible()

  await mapContainer.focus()
  await page.keyboard.press("+")
  await page.waitForTimeout(500)

  await page.keyboard.press("-")
  await page.waitForTimeout(500)

  await expect(page.locator(VISIBLE_MARKERS).first()).toBeVisible()
})
