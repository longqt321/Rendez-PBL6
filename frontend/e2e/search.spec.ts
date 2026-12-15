import { expect, test } from "@playwright/test"

const peopleResults = (page: import("@playwright/test").Page) =>
  page.getByRole("list", { name: "Kết quả tìm kiếm người dùng" })

const suggestions = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Gợi ý theo dõi" })

test("tab Người: theo dõi rồi bỏ theo dõi ngay trong kết quả", async ({ page }) => {
  await page.goto("/search?q=lananh")
  await page.getByRole("tab", { name: "Người" }).click()

  const row = peopleResults(page).getByRole("listitem").first()
  await expect(row).toContainText("Lan Anh")

  await row.getByRole("button", { name: "Theo dõi", exact: true }).click()
  await expect(row.getByRole("button", { name: "Đang theo dõi" })).toBeVisible()

  await row.getByRole("button", { name: "Đang theo dõi" }).click()
  await expect(row.getByRole("button", { name: "Theo dõi", exact: true })).toBeVisible()
})

test("khối Gợi ý theo dõi hiện với dữ liệu mock", async ({ page }) => {
  await page.goto("/search?q=lananh")
  await page.getByRole("tab", { name: "Người" }).click()

  await expect(suggestions(page)).toBeVisible()
  await expect(
    suggestions(page).getByRole("heading", { level: 2, name: "Gợi ý theo dõi" }),
  ).toBeVisible()
  await expect(suggestions(page).getByRole("listitem").first()).toBeVisible()
})

test("theo dõi hết gợi ý → khối biến mất", async ({ page }) => {
  await page.goto("/search?q=lananh")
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

  await expect(menuButton.locator("svg.lucide-user")).toBeVisible()

  await page.evaluate(() => {
    window.history.pushState(null, "", "/search?q=lananh")
    window.dispatchEvent(new PopStateEvent("popstate"))
  })
  await page.getByRole("tab", { name: "Người" }).click()

  await expect(suggestions(page)).toBeHidden()

  await peopleResults(page).getByRole("button", { name: "Theo dõi", exact: true }).first().click()
  await expect(page).toHaveURL(/\/login\?next=%2Fsearch%3Fq%3Dlananh/u)
})
