import { beforeEach, describe, expect, it } from "vitest"
import { api } from "@/lib/axios"
import { completeOnboarding } from "./complete-onboarding"
import type { OnboardingCompleteInput } from "../types/onboarding"

const VALID_PAYLOAD: OnboardingCompleteInput = {
  vibes: ["cafe", "bakery", "bar"],
  priceLevel: 2,
  districts: ["Hải Châu"],
  needs: ["date", "friends"],
  timeSlots: ["evening", "late_night"],
  amenities: ["quiet", "wifi"],
  companions: ["close_friends"],
}

describe("completeOnboarding", () => {
  beforeEach(() => {
    window.__setMockOnboardingCompleted?.(false)
  })

  it("hoàn tất một lần, cập nhật /me và lần thứ hai trả 409", async () => {
    await completeOnboarding(VALID_PAYLOAD)

    const me = await api.get<{ onboardingCompleted: boolean }>("/me")
    expect(me.data.onboardingCompleted).toBe(true)

    await expect(completeOnboarding(VALID_PAYLOAD)).rejects.toMatchObject({ status: 409 })
  })

  it("từ chối payload thiếu dữ liệu bắt buộc", async () => {
    await expect(
      api.post("/onboarding/complete", {
        ...VALID_PAYLOAD,
        vibes: ["cafe"],
      }),
    ).rejects.toMatchObject({ status: 400 })
  })
})
