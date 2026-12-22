import { beforeEach, describe, expect, it } from "vitest"
import { api } from "@/lib/axios"
import { getTaste } from "./get-taste"
import { updateTaste } from "./update-taste"

describe("taste API", () => {
  beforeEach(async () => {
    await api.put("/me/taste", { vibes: [], priceLevel: null, districts: [] })
  })

  it("GET /me/taste trả về gu mặc định", async () => {
    const { taste } = await getTaste()
    expect(taste.vibes).toEqual([])
    expect(taste.priceLevel).toBeNull()
    expect(taste.districts).toEqual([])
  })

  it("PUT /me/taste lưu gu và GET phản ánh dữ liệu mới", async () => {
    const saved = await updateTaste({
      vibes: ["cafe", "street-food"],
      priceLevel: 2,
      districts: ["Hải Châu", "Sơn Trà"],
    })
    expect(saved.taste.vibes).toEqual(["cafe", "street-food"])
    expect(saved.taste.priceLevel).toBe(2)
    expect(saved.taste.districts).toEqual(["Hải Châu", "Sơn Trà"])
    expect(saved.taste.updatedAt).toEqual(expect.any(String))

    const { taste } = await getTaste()
    expect(taste).toEqual(saved.taste)
  })

  it("PUT /me/taste từ chối vibe không hợp lệ", async () => {
    await expect(
      api.put("/me/taste", { vibes: ["khong-hop-le"], priceLevel: null, districts: [] }),
    ).rejects.toThrow()
  })
})
