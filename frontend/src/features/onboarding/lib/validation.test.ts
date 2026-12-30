import { describe, expect, it } from "vitest"
import {
  EMPTY_ONBOARDING_DRAFT,
  toggleInList,
  validateOnboardingStage,
  type OnboardingDraft,
} from "./validation"

function draft(overrides: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return { ...EMPTY_ONBOARDING_DRAFT, ...overrides }
}

describe("validateOnboardingStage", () => {
  it("stage 1 yêu cầu ít nhất 3 sở thích và mức giá, khu vực là tùy chọn", () => {
    expect(validateOnboardingStage(1, draft())).toEqual([
      "Chọn ít nhất 3 sở thích",
      "Chọn mức giá mong muốn",
    ])

    expect(
      validateOnboardingStage(1, draft({ vibes: ["cafe", "bakery", "bar"], priceLevel: 2 })),
    ).toEqual([])
  })

  it("stage 1 chặn quá 6 khu vực", () => {
    const errors = validateOnboardingStage(
      1,
      draft({
        vibes: ["cafe", "bakery", "bar"],
        priceLevel: 1,
        districts: ["a", "b", "c", "d", "e", "f", "g"],
      }),
    )
    expect(errors).toContain("Chọn tối đa 6 khu vực")
  })

  it("stage 2 yêu cầu needs 1-4, timeSlots 1-5 và amenities tối đa 6", () => {
    expect(validateOnboardingStage(2, draft())).toEqual([
      "Chọn ít nhất 1 nhu cầu",
      "Chọn ít nhất 1 khung giờ",
    ])

    expect(
      validateOnboardingStage(
        2,
        draft({
          needs: ["work_study", "date", "friends", "family", "solo_relax"],
          timeSlots: [
            "morning",
            "noon",
            "afternoon",
            "evening",
            "late_night",
            "morning",
          ] as OnboardingDraft["timeSlots"],
          amenities: ["quiet", "view", "parking", "aircon", "wifi", "late_open"],
        }),
      ),
    ).toEqual(["Chọn tối đa 4 nhu cầu", "Chọn tối đa 5 khung giờ"])

    expect(
      validateOnboardingStage(
        2,
        draft({
          needs: ["date"],
          timeSlots: ["evening"],
          amenities: ["quiet"],
        }),
      ),
    ).toEqual([])
  })

  it("stage 3 yêu cầu 1-3 nhóm người đi cùng", () => {
    expect(validateOnboardingStage(3, draft())).toEqual(["Chọn ít nhất 1 nhóm người đi cùng"])
    expect(
      validateOnboardingStage(3, draft({ companions: ["solo", "group", "partner", "family"] })),
    ).toEqual(["Chọn tối đa 3 nhóm người đi cùng"])
    expect(validateOnboardingStage(3, draft({ companions: ["partner"] }))).toEqual([])
  })
})

describe("toggleInList", () => {
  it("thêm/bỏ phần tử và tôn trọng giới hạn tối đa", () => {
    expect(toggleInList(["a"], "b")).toEqual(["a", "b"])
    expect(toggleInList(["a", "b"], "a")).toEqual(["b"])
    expect(toggleInList(["a", "b"], "c", 2)).toEqual(["a", "b"])
  })
})
