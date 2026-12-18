import type { Page } from "@playwright/test"
import { expect, test } from "./fixtures.js"

import { e2eAccount } from "./credentials.js"

test.use({ freshSession: true })

test.describe.configure({ mode: "serial" })

async function openLoginAsGuest(page: Page): Promise<void> {
  await page.goto("/discover")
  const menuButton = page.getByRole("button", { name: "Mở menu người dùng" })
  await expect(menuButton).toBeVisible()
  await menuButton.click()
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click()
  await expect(menuButton).toBeHidden()

  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/login$/u)
  await expect(page.getByLabel("Email")).toBeVisible()
}

async function openRegisterAsGuest(page: Page): Promise<void> {
  await page.goto("/discover")
  const menuButton = page.getByRole("button", { name: "Mở menu người dùng" })
  await expect(menuButton).toBeVisible()
  await menuButton.click()
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click()
  await expect(menuButton).toBeHidden()

  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/login$/u)
  await page.getByRole("link", { name: "Đăng ký" }).click()
  await expect(page).toHaveURL(/\/register$/u)
}

test("đăng nhập sai mật khẩu hiện lỗi, đúng mật khẩu về trang khám phá", async ({ page }) => {
  const account = e2eAccount()
  await openLoginAsGuest(page)

  await page.getByLabel("Email").fill(account.email)
  await page.getByLabel("Mật khẩu", { exact: true }).fill("sai-mat-khau")
  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page.getByText("Email hoặc mật khẩu không đúng")).toBeVisible()

  await page.getByLabel("Mật khẩu", { exact: true }).fill(account.password)
  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/discover$/u)
})

test("đã đăng nhập mở /login bị chuyển về /discover", async ({ page }) => {
  await page.goto("/login")
  await expect(page).toHaveURL(/\/discover$/u)
})

test("đã đăng nhập mở /login?next=… được đưa về đúng trang next", async ({ page }) => {
  await page.goto("/login?next=/profile")
  await expect(page).toHaveURL(/\/profile$/u)
})

test("?next= không phải path relative thì bị bỏ qua (chống open redirect)", async ({ page }) => {
  await page.goto("/login?next=https%3A%2F%2Fevil.example.com")
  await expect(page).toHaveURL(/\/discover$/u)
})

test("email để trống báo 'Cần nhập email'", async ({ page }) => {
  await openLoginAsGuest(page)
  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page.getByText("Cần nhập email")).toBeVisible()
})

test("đăng ký tài khoản mới → yêu cầu đồng ý điều khoản và hiện màn hình kiểm tra email", async ({
  page,
}) => {
  const handle = `e2e_${Date.now().toString(36).slice(-6)}`
  await openRegisterAsGuest(page)

  await page.getByLabel("Tên hiển thị").fill("E2E Tester")
  await page.getByLabel("Email").fill(`${handle}@rendez.test`)
  await page.getByLabel("Tên người dùng").fill(handle)
  await page.getByLabel("Mật khẩu", { exact: true }).fill("password123")
  await page.getByLabel("Nhập lại mật khẩu").fill("password123")
  await page.getByRole("button", { name: "Đăng ký" }).click()
  await expect(page.getByText(/Bạn cần đồng ý Điều khoản sử dụng/i)).toBeVisible()

  await page.getByRole("checkbox").click()
  await page.getByRole("button", { name: "Đăng ký" }).click()

  await expect(page.getByText("Kiểm tra email của bạn")).toBeVisible()
  await expect(
    page.getByText(`Chúng tôi đã gửi link xác thực tới ${handle}@rendez.test`),
  ).toBeVisible()
  await expect(page.getByRole("button", { name: "Gửi lại email xác thực" })).toBeVisible()
})

test("chưa xác thực email không đăng nhập được; gửi lại mail xong đăng nhập được", async ({
  page,
}) => {
  test.skip(!!process.env.E2E_BACKEND_URL, "Chỉ chạy project mock")
  const handle = `e2e_${Date.now().toString(36).slice(-6)}`
  const email = `${handle}@rendez.test`

  await openRegisterAsGuest(page)
  await page.getByLabel("Tên hiển thị").fill("E2E Tester")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Tên người dùng").fill(handle)
  await page.getByLabel("Mật khẩu", { exact: true }).fill("password123")
  await page.getByLabel("Nhập lại mật khẩu").fill("password123")
  await page.getByRole("checkbox").click()
  await page.getByRole("button", { name: "Đăng ký" }).click()
  await expect(page.getByText("Kiểm tra email của bạn")).toBeVisible()

  await page.getByRole("link", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/login$/u)
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Mật khẩu", { exact: true }).fill("password123")
  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page.getByText(/chưa được xác thực/i)).toBeVisible()

  await page.getByRole("button", { name: "Gửi lại email xác thực" }).click()
  await expect(page.getByText("Đã gửi lại email xác thực")).toBeVisible()

  await page.getByRole("button", { name: "Đăng nhập" }).click()
  await expect(page).toHaveURL(/\/discover$/u)
})

test("trang /verify-email: ?verified=1 → thành công, thiếu marker/?error= → link không hợp lệ", async ({
  page,
}) => {
  await page.goto("/verify-email?verified=1")
  await expect(page.getByText("Email đã được xác thực")).toBeVisible()

  await page.goto("/verify-email")
  await expect(page.getByText("Chưa xác thực được email")).toBeVisible()
  await expect(page.getByLabel("Email")).toBeVisible()

  await page.goto("/verify-email?error=TOKEN_EXPIRED")

  await expect(page.getByText("Link đã hết hạn. Hãy yêu cầu link mới.")).toBeVisible()
  await expect(page.getByLabel("Email")).toBeVisible()
})

test("quên mật khẩu luôn hiện thông báo trung tính", async ({ page }) => {
  await page.goto("/forgot-password")

  await page.getByLabel("Email").fill("khong-ton-tai@rendez.test")
  await page.getByRole("button", { name: "Gửi link đặt lại" }).click()
  await expect(page.getByText("Đã gửi yêu cầu")).toBeVisible()
})

test("trang đặt lại mật khẩu thiếu token hiện cảnh báo", async ({ page }) => {
  await page.goto("/reset-password")
  await expect(page.getByText("Không thể đặt lại mật khẩu")).toBeVisible()
})
