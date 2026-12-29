import { describe, expect, it } from "vitest"
import { isChunkLoadError } from "./chunk-errors"

describe("isChunkLoadError", () => {
  it("nhận diện lỗi tải module động", () => {
    expect(isChunkLoadError(new Error("Failed to fetch dynamically imported module"))).toBe(true)
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true)
    expect(isChunkLoadError(new Error("Loading chunk 42 failed"))).toBe(true)
  })

  it("không coi lỗi thường là lỗi chunk", () => {
    expect(isChunkLoadError(new Error("Network Error"))).toBe(false)
    expect(isChunkLoadError("validation failed")).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })
})
