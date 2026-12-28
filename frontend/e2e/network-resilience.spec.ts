import { expect, test } from "./fixtures.js"

test.skip(!!process.env.E2E_BACKEND_URL, "Chỉ chạy project mock")

test("hiển thị ErrorState khi server lỗi và phục hồi thành công khi bấm Thử lại", async ({
  page,
}) => {
  await page.goto("/discover")
  await expect(page.locator('a[href^="/discover/"]').first()).toBeVisible({ timeout: 10_000 })

  await page.evaluate(() => {
    const win = window as unknown as { __setMockScenario?: (name: string) => void }
    win.__setMockScenario?.("server-error")
  })

  await page
    .getByRole("button", { name: /Mở bộ lọc|Bộ lọc/u })
    .first()
    .click()
  await page.getByRole("button", { name: "Hải Châu", exact: true }).click()
  await page.keyboard.press("Escape")

  const errorHeading = page.getByText("Không tải được danh sách địa điểm")
  await expect(errorHeading).toBeVisible({ timeout: 10_000 })

  const retryBtn = page.getByRole("button", { name: "Thử lại" })
  await expect(retryBtn).toBeVisible()

  await page.evaluate(() => {
    const win = window as unknown as { __setMockScenario?: (name: string) => void }
    win.__setMockScenario?.("ok")
  })

  await retryBtn.click()

  await expect(errorHeading).not.toBeVisible()
  const placeCards = page.locator('a[href^="/discover/"]')
  await expect(placeCards.first()).toBeVisible({ timeout: 10_000 })
  expect(await placeCards.count()).toBeGreaterThan(0)
})
