import {
  ONBOARDING_LIMITS,
  type OnboardingAmenity,
  type OnboardingCompanion,
  type OnboardingNeed,
  type OnboardingPriceLevel,
  type OnboardingTimeSlot,
  type OnboardingVibe,
} from "../types/onboarding"

export type OnboardingStage = 1 | 2 | 3

export interface OnboardingDraft {
  vibes: OnboardingVibe[]
  priceLevel: OnboardingPriceLevel | null
  districts: string[]
  needs: OnboardingNeed[]
  timeSlots: OnboardingTimeSlot[]
  amenities: OnboardingAmenity[]
  companions: OnboardingCompanion[]
}

export const EMPTY_ONBOARDING_DRAFT: OnboardingDraft = {
  vibes: [],
  priceLevel: null,
  districts: [],
  needs: [],
  timeSlots: [],
  amenities: [],
  companions: [],
}

export function validateOnboardingStage(stage: OnboardingStage, draft: OnboardingDraft): string[] {
  const errors: string[] = []

  if (stage === 1) {
    if (draft.vibes.length < ONBOARDING_LIMITS.minVibes) {
      errors.push(`Chọn ít nhất ${ONBOARDING_LIMITS.minVibes} sở thích`)
    }
    if (draft.priceLevel === null) {
      errors.push("Chọn mức giá mong muốn")
    }
    if (draft.districts.length > ONBOARDING_LIMITS.maxDistricts) {
      errors.push(`Chọn tối đa ${ONBOARDING_LIMITS.maxDistricts} khu vực`)
    }
  }

  if (stage === 2) {
    if (draft.needs.length < ONBOARDING_LIMITS.minNeeds) {
      errors.push(`Chọn ít nhất ${ONBOARDING_LIMITS.minNeeds} nhu cầu`)
    }
    if (draft.needs.length > ONBOARDING_LIMITS.maxNeeds) {
      errors.push(`Chọn tối đa ${ONBOARDING_LIMITS.maxNeeds} nhu cầu`)
    }
    if (draft.timeSlots.length < ONBOARDING_LIMITS.minTimeSlots) {
      errors.push(`Chọn ít nhất ${ONBOARDING_LIMITS.minTimeSlots} khung giờ`)
    }
    if (draft.timeSlots.length > ONBOARDING_LIMITS.maxTimeSlots) {
      errors.push(`Chọn tối đa ${ONBOARDING_LIMITS.maxTimeSlots} khung giờ`)
    }
    if (draft.amenities.length > ONBOARDING_LIMITS.maxAmenities) {
      errors.push(`Chọn tối đa ${ONBOARDING_LIMITS.maxAmenities} tiện ích`)
    }
  }

  if (stage === 3) {
    if (draft.companions.length < ONBOARDING_LIMITS.minCompanions) {
      errors.push(`Chọn ít nhất ${ONBOARDING_LIMITS.minCompanions} nhóm người đi cùng`)
    }
    if (draft.companions.length > ONBOARDING_LIMITS.maxCompanions) {
      errors.push(`Chọn tối đa ${ONBOARDING_LIMITS.maxCompanions} nhóm người đi cùng`)
    }
  }

  return errors
}

export function toggleInList<T>(list: T[], value: T, max?: number): T[] {
  if (list.includes(value)) return list.filter((item) => item !== value)
  if (max !== undefined && list.length >= max) return list
  return [...list, value]
}
