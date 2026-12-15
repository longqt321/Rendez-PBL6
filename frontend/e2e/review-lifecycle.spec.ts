import { expect, test } from "@playwright/test"

test("vòng đời đánh giá quán: viết mới → sửa → xoá đánh giá", async ({ page }) => {
  await page.goto("/discover/banh-xeo-ba-duong")

  await expect(page.getByRole("heading", { name: "Bánh xèo Bà Dưỡng" })).toBeVisible()

  const writeReviewBtn = page.getByRole("button", { name: "Viết đánh giá" })

  if (await writeReviewBtn.isVisible()) {
    await writeReviewBtn.click()
    await expect(page.getByText("Bạn thấy quán này thế nào?")).toBeVisible()

    await page.getByRole("button", { name: "Phải thử Xuất sắc, rất đáng đi" }).click()

    await page.locator("#review-content").fill("Bánh xèo giòn rụm, nước chấm đậm đà xuất sắc!")

    await page.getByRole("button", { name: "Gửi đánh giá" }).click()

    await expect(page.getByText("Đã gửi đánh giá, cảm ơn bạn!")).toBeVisible()
  }

  const editBtn = page.getByRole("button", { name: "Sửa đánh giá" })
  await expect(editBtn).toBeVisible()
  await editBtn.click()

  await expect(page.getByText("Đánh giá của bạn")).toBeVisible()
  await page.getByRole("button", { name: "Rất ngon Hài lòng, sẽ quay lại" }).click()
  await page.locator("#review-content").fill("Đã quay lại lần 2, bánh xèo vẫn ngon nhưng hơi đông.")

  await page.getByRole("button", { name: "Cập nhật" }).click()
  await expect(page.getByText("Đã cập nhật đánh giá")).toBeVisible()

  await page.getByRole("button", { name: "Xoá đánh giá" }).click()

  const confirmDialog = page.getByRole("alertdialog")
  await expect(confirmDialog).toBeVisible()
  await confirmDialog.getByRole("button", { name: "Xoá" }).click()

  await expect(page.getByText("Đã xoá đánh giá")).toBeVisible()

  await expect(page.getByRole("button", { name: "Viết đánh giá" })).toBeVisible()
})
