import { expect, test } from "./fixtures.js"

test.use({ freshSession: true })

const backendRun = !!process.env.E2E_BACKEND_URL
const query = backendRun ? "quanghuy" : "lananh"
const expectedName = backendRun ? "Quang Huy" : "Lan Anh"

const peopleResults = (page: import("@playwright/test").Page) =>
  page.getByRole("list", { name: "Kết quả tìm kiếm người dùng" })

const suggestions = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Gợi ý theo dõi" })

test("xoá từ khoá trên /search quay về trang tìm kiếm và bỏ q", async ({ page }) => {
  await page.goto(`/search?q=${query}`)
  await expect(page.getByRole("heading", { name: /Kết quả cho/u })).toBeVisible()

  await page.getByRole("button", { name: "Xoá từ khoá tìm kiếm" }).click()
  await expect(page).toHaveURL(/\/search$/u)
  await expect(page.getByRole("heading", { name: "Tìm kiếm" })).toBeVisible()
})

test("tab Người: theo dõi rồi bỏ theo dõi ngay trong kết quả", async ({ page }) => {
  await page.goto(`/search?q=${query}`)
  await page.getByRole("tab", { name: "Người" }).click()

  const row = peopleResults(page).getByRole("listitem").first()
  await expect(row).toContainText(expectedName)

  await row.getByRole("button", { name: "Theo dõi", exact: true }).click()
  await expect(row.getByRole("button", { name: "Đang theo dõi" })).toBeVisible()

  await row.getByRole("button", { name: "Đang theo dõi" }).click()
  await expect(row.getByRole("button", { name: "Theo dõi", exact: true })).toBeVisible()
})

test("khối Gợi ý theo dõi hiện với dữ liệu mock", async ({ page }) => {
  await page.goto(`/search?q=${query}`)
  await page.getByRole("tab", { name: "Người" }).click()

  await expect(suggestions(page)).toBeVisible()
  await expect(
    suggestions(page).getByRole("heading", { level: 2, name: "Gợi ý theo dõi" }),
  ).toBeVisible()
  await expect(suggestions(page).getByRole("listitem").first()).toBeVisible()
})

test("theo dõi hết gợi ý → khối biến mất", async ({ page }) => {
  test.skip(backendRun, "Dữ liệu seed thật có nhiều hơn 5 gợi ý")
  await page.goto(`/search?q=${query}`)
  await page.getByRole("tab", { name: "Người" }).click()

  await expect(suggestions(page).getByRole("listitem").first()).toBeVisible()

  const items = suggestions(page).getByRole("listitem")
  for (let index = 0; index < 5; index += 1) {
    const beforeCount = await items.count()
    if (beforeCount === 0) break
    const button = suggestions(page).getByRole("button", { name: "Theo dõi", exact: true }).first()
    if ((await button.count()) === 0) break
    await button.click()
    await expect(items).toHaveCount(beforeCount - 1)
  }

  await expect(suggestions(page)).toBeHidden()
})

test("guest bấm theo dõi → về /login kèm next", async ({ page }) => {
  await page.goto("/discover")
  const menuButton = page.getByRole("button", { name: "Mở menu người dùng" })
  await menuButton.click()
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click()

  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible()

  await page.evaluate((q) => {
    window.history.pushState(null, "", `/search?q=${q}`)
    window.dispatchEvent(new PopStateEvent("popstate"))
  }, query)
  await page.getByRole("tab", { name: "Người" }).click()

  await expect(suggestions(page)).toBeHidden()

  await peopleResults(page).getByRole("button", { name: "Theo dõi", exact: true }).first().click()
  await expect(page).toHaveURL(
    (url) => url.pathname === "/login" && url.searchParams.get("next") === `/search?q=${query}`,
  )
})
