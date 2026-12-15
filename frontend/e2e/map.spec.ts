import { expect, test } from "@playwright/test"

const VISIBLE_MARKERS = ".custom-place-marker, .place-cluster-marker"

test("bản đồ nạp pin theo vùng xem, nhiều hơn một trang lưới", async ({ page }) => {
  await page.goto("/map")

  const markers = page.locator(VISIBLE_MARKERS)
  await expect(markers.first()).toBeVisible({ timeout: 10_000 })
  expect(await markers.count()).toBeGreaterThan(9)

  const counter = page.getByText(/Đang hiển thị [\d/]+ địa điểm/)
  await expect(counter).toBeVisible()
  const count = Number((await counter.textContent())?.match(/\d+/)?.[0])
  expect(count).toBeGreaterThan(9)
})

test("vùng đông quán được gom cụm, bấm cụm để phóng to", async ({ page }) => {
  await page.goto("/map")
  await expect(page.locator(VISIBLE_MARKERS).first()).toBeVisible({ timeout: 10_000 })

  const clusters = page.locator(".place-cluster-marker")
  await expect(clusters.first()).toBeVisible({ timeout: 10_000 })

  const tileZoom = async () =>
    page.locator(".leaflet-proxy").evaluate((el) => {
      const transform = getComputedStyle(el).transform
      const match = /matrix\(([^)]+)\)/.exec(transform)
      const scale = match ? Number(match[1].split(",")[0]) : 1
      return Math.log2(scale)
    })
  const zoomBefore = await tileZoom()

  await clusters.first().click({ force: true })

  await expect.poll(tileZoom, { timeout: 10_000 }).toBeGreaterThan(zoomBefore)
})

test("pan sang vùng khác nạp lại pin của vùng đó", async ({ page }) => {
  await page.goto("/map")
  await expect(page.locator(VISIBLE_MARKERS).first()).toBeVisible({ timeout: 10_000 })

  const counter = page.getByText(/Đang hiển thị [\d/]+ địa điểm/)
  const before = await counter.textContent()

  const map = page.locator(".leaflet-container")
  const box = await map.boundingBox()
  if (!box) throw new Error("Không lấy được khung bản đồ")
  const y = box.y + Math.min(300, box.height / 2)
  const x = box.x + Math.min(300, box.width / 2)
  await page.mouse.move(x + 200, y)
  await page.mouse.down()
  await page.mouse.move(x - 200, y, { steps: 12 })
  await page.mouse.up()

  await expect(counter).not.toHaveText(before ?? "", { timeout: 10_000 })
  await expect(page.locator(VISIBLE_MARKERS).first()).toBeVisible()
})
