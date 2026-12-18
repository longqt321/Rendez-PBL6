import { expect, test } from "./fixtures.js"

import { e2eAccount } from "./credentials.js"

test.use({ freshSession: true })

test("đăng xuất rồi đăng nhập lại qua form /login", async ({ page }) => {
  const account = e2eAccount()

  await page.goto("/discover")
  const menuButton = page.getByRole("button", { name: "Mở menu người dùng" })
  await expect(menuButton).toBeVisible()
  await menuButton.click()
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click()
  await expect(page.getByRole("menu")).toBeHidden()

  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/login$/u)
  await expect(page.getByLabel("Email")).toBeVisible()

  await page.getByLabel("Email").fill(account.email)
  await page.getByLabel("Mật khẩu", { exact: true }).fill(account.password)
  await page.getByRole("button", { name: "Đăng nhập" }).click()

  await expect(page).toHaveURL(/\/discover$/u)
  await expect(menuButton).toContainText("MA")

  await menuButton.click()
  await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible()
})
