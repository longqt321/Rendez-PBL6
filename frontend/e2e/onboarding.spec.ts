import { expect, test } from "./fixtures.js"

test.describe("onboarding bắt buộc", () => {
  test("người dùng mới bị buộc hoàn tất 3 bước, không thể bỏ qua và vào được ứng dụng", async ({
    page,
  }) => {
    await page.goto("/discover")
    await page.evaluate(() => {
      window.localStorage.setItem("rendez_mock_onboarding_completed", "false")
    })
    await page.reload()
    await expect(page).toHaveURL(/\/onboarding\?next=%2Fdiscover$/u)
    await expect(page.getByRole("heading", { level: 1, name: "Sở thích của bạn" })).toBeVisible()

    await expect(page.getByRole("button", { name: /Bỏ qua|Đóng/u })).toHaveCount(0)

    await page.getByRole("button", { name: "Tiếp theo" }).click()
    await expect(page.getByText("Chọn ít nhất 3 sở thích", { exact: true })).toBeVisible()
    await expect(page.getByText("Chọn mức giá mong muốn", { exact: true })).toBeVisible()
    await expect(page).toHaveURL(/\/onboarding/u)

    await page.getByRole("button", { name: "Cà phê & Làm việc" }).click()
    await page.getByRole("button", { name: "Tiệm bánh" }).click()
    await page.getByRole("button", { name: "Bar & Chill tối" }).click()
    await page.getByRole("radio", { name: "Vừa phải (100–200k)" }).click()
    await page.getByRole("button", { name: "Hải Châu" }).click()
    await page.getByRole("button", { name: "Tiếp theo" }).click()

    await expect(
      page.getByRole("heading", { level: 1, name: "Nhu cầu và thời gian" }),
    ).toBeVisible()

    await page.getByRole("button", { name: "Tiếp theo" }).click()
    await expect(page.getByText("Chọn ít nhất 1 nhu cầu", { exact: true })).toBeVisible()
    await expect(page.getByText("Chọn ít nhất 1 khung giờ", { exact: true })).toBeVisible()

    await page.getByRole("button", { name: "Hẹn hò" }).click()
    await page.getByRole("button", { name: "Tối" }).click()
    await page.getByRole("button", { name: "Yên tĩnh" }).click()
    await page.getByRole("button", { name: "Tiếp theo" }).click()

    await expect(page.getByRole("heading", { level: 1, name: "Đi cùng ai?" })).toBeVisible()

    await page.getByRole("button", { name: "Quay lại" }).click()
    await expect(
      page.getByRole("heading", { level: 1, name: "Nhu cầu và thời gian" }),
    ).toBeVisible()
    await expect(page.getByRole("button", { name: "Tối" })).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: "Tiếp theo" }).click()

    await page.getByRole("button", { name: "Hoàn tất" }).click()
    await expect(page.getByText("Chọn ít nhất 1 nhóm người đi cùng", { exact: true })).toBeVisible()
    await expect(page).toHaveURL(/\/onboarding/u)

    await page.getByRole("button", { name: "Bạn thân" }).click()
    await page.getByRole("button", { name: "Hoàn tất" }).click()

    await expect(page).toHaveURL(/\/discover$/u)
    await expect(
      page.getByRole("heading", { level: 1, name: "Khám phá địa điểm Đà Nẵng" }),
    ).toBeVisible()

    await page.reload()
    await expect(page).toHaveURL(/\/discover$/u)

    await page.goto("/profile")
    await expect(page.getByRole("heading", { level: 1, name: "Minh Anh" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Chỉnh sửa hồ sơ" })).toBeVisible()
    await expect(page.locator("aside")).toBeVisible()
    await expect(page.getByText(/Gu của bạn|Gu ăn uống|Cà phê & Làm việc/u)).toHaveCount(0)
  })

  test("người dùng đã hoàn tất mặc định không bị chuyển hướng khỏi ứng dụng", async ({ page }) => {
    await page.goto("/profile")
    await expect(page).toHaveURL(/\/profile$/u)
    await expect(page.getByRole("heading", { level: 1, name: "Minh Anh" })).toBeVisible()
  })
})
