import { expect, test } from "./fixtures.js"

test("tài khoản người dùng thường mở /admin bị chặn với màn hình không có quyền", async ({
  page,
}) => {
  await page.goto("/admin")
  await expect(page.getByText("Không có quyền truy cập")).toBeVisible()
  await expect(page.getByRole("button", { name: "Về trang Khám phá" })).toBeVisible()
})

test("đăng nhập bằng tài khoản admin vào được bảng điều khiển /admin", async ({ page }) => {
  test.skip(!!process.env.E2E_BACKEND_URL, "Chỉ chạy project mock")

  await page.goto("/discover")
  const menuButton = page.getByRole("button", { name: "Mở menu người dùng" })
  await expect(menuButton).toBeVisible()
  await menuButton.click()
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click()
  await expect(menuButton).toBeHidden()

  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/login$/u)
  await page.getByLabel("Email").fill("admin@rendez.test")
  await page.getByLabel("Mật khẩu", { exact: true }).fill("password123")
  await page.getByRole("button", { name: "Đăng nhập" }).click()

  await expect(page).toHaveURL(/\/admin/u)
  await expect(page.getByRole("button", { name: "Tổng quan", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Báo cáo", exact: true })).toBeVisible()
})
