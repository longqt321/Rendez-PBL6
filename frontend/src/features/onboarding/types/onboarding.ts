import {
  ONBOARDING_AMENITIES,
  ONBOARDING_COMPANIONS,
  ONBOARDING_NEEDS,
  ONBOARDING_TIME_SLOTS,
  TASTE_VIBES,
  type OnboardingAmenity,
  type OnboardingCompanion,
  type OnboardingNeed,
  type OnboardingTimeSlot,
  type TastePriceLevel,
  type TasteVibe,
} from "@rendez/schema"

export const ONBOARDING_VIBES = TASTE_VIBES

export type OnboardingVibe = TasteVibe
export type OnboardingPriceLevel = TastePriceLevel
export type { OnboardingAmenity, OnboardingCompanion, OnboardingNeed, OnboardingTimeSlot }

export { ONBOARDING_AMENITIES, ONBOARDING_COMPANIONS, ONBOARDING_NEEDS, ONBOARDING_TIME_SLOTS }

export interface OnboardingOption<T extends string> {
  readonly id: T
  readonly label: string
}

export const ONBOARDING_VIBE_OPTIONS: readonly OnboardingOption<OnboardingVibe>[] = [
  { id: "cafe", label: "Cà phê & Làm việc" },
  { id: "restaurant", label: "Đặc sản & Hải sản" },
  { id: "street-food", label: "Ăn vặt đường phố" },
  { id: "bakery", label: "Tiệm bánh" },
  { id: "bar", label: "Bar & Chill tối" },
  { id: "dessert", label: "Trà sữa & Tráng miệng" },
  { id: "entertainment", label: "Giải trí & Vui chơi" },
]

export const ONBOARDING_PRICE_OPTIONS: readonly OnboardingOption<`${OnboardingPriceLevel}`>[] = [
  { id: "1", label: "Bình dân (<100k)" },
  { id: "2", label: "Vừa phải (100–200k)" },
  { id: "3", label: "Cao cấp (>200k)" },
]

export const ONBOARDING_NEED_OPTIONS: readonly OnboardingOption<OnboardingNeed>[] = [
  { id: "work_study", label: "Đi làm / học" },
  { id: "date", label: "Hẹn hò" },
  { id: "friends", label: "Tụ tập bạn bè" },
  { id: "family", label: "Gia đình" },
  { id: "solo_relax", label: "Một mình thư giãn" },
  { id: "late_night", label: "Ăn khuya" },
]

export const ONBOARDING_TIME_SLOT_OPTIONS: readonly OnboardingOption<OnboardingTimeSlot>[] = [
  { id: "morning", label: "Sáng" },
  { id: "noon", label: "Trưa" },
  { id: "afternoon", label: "Chiều" },
  { id: "evening", label: "Tối" },
  { id: "late_night", label: "Khuya" },
]

export const ONBOARDING_AMENITY_OPTIONS: readonly OnboardingOption<OnboardingAmenity>[] = [
  { id: "quiet", label: "Yên tĩnh" },
  { id: "view", label: "View đẹp" },
  { id: "parking", label: "Chỗ đậu xe" },
  { id: "aircon", label: "Máy lạnh" },
  { id: "wifi", label: "Wifi" },
  { id: "late_open", label: "Mở khuya" },
]

export const ONBOARDING_COMPANION_OPTIONS: readonly OnboardingOption<OnboardingCompanion>[] = [
  { id: "solo", label: "Một mình" },
  { id: "close_friends", label: "Bạn thân" },
  { id: "group", label: "Nhóm bạn" },
  { id: "partner", label: "Người yêu" },
  { id: "family", label: "Gia đình" },
  { id: "colleagues", label: "Đồng nghiệp" },
]

export const ONBOARDING_LIMITS = {
  minVibes: 3,
  maxDistricts: 6,
  minNeeds: 1,
  maxNeeds: 4,
  minTimeSlots: 1,
  maxTimeSlots: 5,
  maxAmenities: 6,
  minCompanions: 1,
  maxCompanions: 3,
} as const

export interface OnboardingCompleteInput {
  vibes: OnboardingVibe[]
  priceLevel: OnboardingPriceLevel
  districts: string[]
  needs: OnboardingNeed[]
  timeSlots: OnboardingTimeSlot[]
  amenities: OnboardingAmenity[]
  companions: OnboardingCompanion[]
}
