import { expect, test } from "./fixtures.js"

test("thành viên rời phòng lọc nhóm thành công và dọn dẹp trạng thái", async ({ page }) => {
  await page.goto("/rooms")

  const roomName = `Nhóm e2e rời phòng ${Date.now()}`
  await page.getByLabel("Tên phòng (tuỳ chọn)").fill(roomName)
  await page.getByRole("button", { name: "Tạo phòng nhóm" }).click()
  await expect(page.getByText(/Đã tạo phòng/u)).toBeVisible()
  await expect(page).toHaveURL(/\/rooms\/[0-9A-HJKMNP-TV-Z]{6}$/u)

  const leaveBtn = page.getByRole("button", { name: "Rời phòng" })
  await expect(leaveBtn).toBeVisible()
  await leaveBtn.click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Rời phòng" }).click()

  await expect(page.getByText("Đã rời phòng")).toBeVisible()

  await page.goto("/rooms")
  await expect(page.getByRole("link", { name: "Vào lại phòng" })).not.toBeVisible()
})
