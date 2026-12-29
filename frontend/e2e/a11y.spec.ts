import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { expect, test } from "./fixtures.js"

const ROUTES: Array<{ path: string; ready: RegExp | string; needsMain?: boolean }> = [
  { path: "/login", ready: /Đăng nhập/u },
  { path: "/discover", ready: /Tất cả địa điểm/u },
  { path: "/map", ready: /Bản đồ/u },
  { path: "/rooms", ready: /Phòng nhóm/u },
  { path: "/social", ready: /Cộng đồng/u },
  { path: "/search", ready: /Tìm kiếm/u },
  { path: "/saved", ready: /Đã lưu/u },
  { path: "/profile", ready: /Bài đăng/u },
  { path: "/notification", ready: /Thông báo/u },
  { path: "/admin", ready: /Không có quyền truy cập|Tổng quan/u, needsMain: false },
]

async function logoutForLoginPage(page: Page) {
  await page.goto("/discover")
  await page.getByRole("button", { name: "Mở menu người dùng" }).click()
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click()
  await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible()
}

test.describe("A11y smoke (WCAG 2A/AA)", () => {
  for (const route of ROUTES) {
    test(`${route.path} không có vi phạm axe`, async ({ page }) => {
      if (route.path === "/login") await logoutForLoginPage(page)
      await page.goto(route.path)
      if (route.needsMain !== false) {
        await expect(page.locator("main")).toBeVisible()
      }
      await expect(page.getByText(route.ready).first()).toBeVisible({ timeout: 15_000 })
      await expect(page.locator('[aria-label="Đang tải trang"]')).toHaveCount(0)
      await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0)
      if (route.path === "/social") {
        await expect(page.locator('a[href^="/post/"]').first()).toBeVisible({ timeout: 15_000 })
      }

      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()

      expect(
        result.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodes: violation.nodes.map((node) => ({
            target: node.target.join(" "),
            html: node.html,
            summary: node.failureSummary,
          })),
        })),
      ).toEqual([])
    })
  }
})

if (!process.env.E2E_BACKEND_URL) {
  test("admin dashboard không có vi phạm axe", async ({ page }) => {
    await logoutForLoginPage(page)
    await page.goto("/login")
    await page.getByLabel("Email").fill("admin@rendez.test")
    await page.getByLabel("Mật khẩu", { exact: true }).fill("password123")
    await page.getByRole("button", { name: "Đăng nhập" }).click()
    await expect(page).toHaveURL(/\/admin/u)
    await expect(page.getByRole("button", { name: "Tổng quan", exact: true })).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByRole("button", { name: "Làm mới" })).toBeEnabled({ timeout: 15_000 })

    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()

    expect(
      result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map((node) => ({
          target: node.target.join(" "),
          html: node.html,
          summary: node.failureSummary,
        })),
      })),
    ).toEqual([])
  })
}
