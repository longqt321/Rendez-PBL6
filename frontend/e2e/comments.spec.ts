import { expect, test } from "@playwright/test"

test("bình luận bài viết và trả lời lồng 1 cấp", async ({ page }) => {
  await page.goto("/social")

  const uniqueContent = `Bài thảo luận ẩm thực ${Date.now()}`
  const composer = page.getByRole("textbox", { name: "Nội dung bài đăng" })
  if (!(await composer.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: /Bạn vừa ghé quán nào ngon/u }).click()
  }
  await composer.fill(uniqueContent)
  await page.getByRole("button", { name: "Đăng bài" }).click()
  await expect(composer).toHaveValue("")

  await page.locator('a[href^="/post/"]').first().click()
  await expect(page).toHaveURL(/\/post\/[^/]+$/u)

  const commentInput = page.getByLabel("Nội dung bình luận")
  await expect(commentInput).toBeVisible({ timeout: 10_000 })
  await commentInput.fill("Quán này phục vụ rất chu đáo và thân thiện!")
  await page.getByRole("button", { name: "Gửi bình luận" }).click()
  await expect(commentInput).toHaveValue("")

  const rootComment = page.getByText("Quán này phục vụ rất chu đáo và thân thiện!")
  await expect(rootComment).toBeVisible()

  await page.getByRole("button", { name: "Trả lời" }).first().click()

  await expect(page.getByText(/Đang trả lời @/)).toBeVisible()

  await commentInput.fill("Đồng ý với bạn, không gian cũng rất rộng rãi.")
  await page.getByRole("button", { name: "Gửi bình luận" }).click()
  await expect(commentInput).toHaveValue("")

  const replyComment = page.getByText("Đồng ý với bạn, không gian cũng rất rộng rãi.")
  await expect(replyComment).toBeVisible()
})
