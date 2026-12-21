/// <reference lib="dom" />
import { expect, test } from "./fixtures.js"

const postLinks = (page: import("@playwright/test").Page) => page.locator('a[href^="/post/"]')

async function postViaComposer(page: import("@playwright/test").Page, caption: string) {
  const composer = page.getByRole("textbox", { name: "Nội dung bài đăng" })
  if (!(await composer.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: /Bạn vừa ghé quán nào ngon/u }).click()
  }
  await composer.fill(caption)
  await page.getByRole("button", { name: "Đăng bài" }).click()

  await expect(composer).toHaveValue("")
}

test("feed có bài đăng và phân trang khi cuộn", async ({ page }) => {
  await page.goto("/social")
  for (let i = 1; i <= 7; i += 1) {
    await postViaComposer(page, `Bài kiểm tra e2e ${i}`)
  }

  await expect(postLinks(page).first()).toBeVisible()
  const before = await postLinks(page).count()

  for (let i = 0; i < 3; i += 1) {
    await page.mouse.wheel(0, 20_000)
    await page.waitForTimeout(500)
  }
  const after = await postLinks(page).count()
  expect(after).toBeGreaterThan(before)
})

test("tab bài đăng của tôi có nội dung", async ({ page }) => {
  await page.goto("/social")
  await postViaComposer(page, "Bài kiểm tra tab bài đăng")

  await page.getByRole("button", { name: "Mở menu người dùng" }).click()
  await page.getByRole("menuitem", { name: "Trang cá nhân" }).click()

  await expect(page.getByRole("tab", { name: "Bài đăng" })).toBeVisible()
  await expect(page.locator('a[href^="/post/"]').first()).toBeVisible()
})

test("tab Đang theo dõi hiện empty state khi chưa theo dõi ai", async ({ page }) => {
  await page.goto("/social")
  await postViaComposer(page, "Bài của tôi không thuộc feed following")

  await page.getByRole("tab", { name: "Đang theo dõi" }).click()
  await expect(page.getByText("Theo dõi ai đó để thấy bài của họ ở đây.")).toBeVisible()
  await expect(postLinks(page)).toHaveCount(0)
})

const ONE_PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

test("đăng bài kèm ảnh qua composer", async ({ page }) => {
  await page.route("https://mock-media.test/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: ONE_PIXEL_PNG }),
  )

  await page.goto("/social")
  const composer = page.getByRole("textbox", { name: "Nội dung bài đăng" })
  if (!(await composer.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: /Bạn vừa ghé quán nào ngon/u }).click()
  }
  await composer.fill("Bài kiểm tra có ảnh đính kèm")

  const fileChooserPromise = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: /Thêm ảnh/ }).click()
  const fileChooser = await fileChooserPromise
  await fileChooser.setFiles([
    { name: "anh-1.png", mimeType: "image/png", buffer: ONE_PIXEL_PNG },
    { name: "anh-2.png", mimeType: "image/png", buffer: ONE_PIXEL_PNG },
  ])

  await expect(page.locator('img[alt^="Ảnh sẽ đính kèm"]')).toHaveCount(2)

  await page.getByRole("button", { name: "Đăng bài" }).click()

  const firstImage = page.locator('img[alt^="Ảnh 1/2 của bài đăng"]').first()
  if (process.env.E2E_BACKEND_URL) {
    const unavailable = page.locator("#main").getByText("Tính năng ảnh chưa được cấu hình")
    await expect
      .poll(async () => (await unavailable.isVisible()) || (await firstImage.isVisible()), {
        timeout: 15_000,
      })
      .toBe(true)
    if (await unavailable.isVisible()) {
      await expect(composer).toHaveValue("Bài kiểm tra có ảnh đính kèm")
      await expect(page.locator('img[alt^="Ảnh sẽ đính kèm"]')).toHaveCount(2)
      return
    }
  }

  await expect(composer).toHaveValue("")
  await expect(firstImage).toBeVisible()

  await expect
    .poll(() => firstImage.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0)
})
