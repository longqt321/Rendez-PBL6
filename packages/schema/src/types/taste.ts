export type TasteVibe =
  | "cafe"
  | "restaurant"
  | "street-food"
  | "bakery"
  | "bar"
  | "dessert"
  | "entertainment";

export type TastePriceLevel = 1 | 2 | 3;

export type OnboardingNeed =
  "work_study" | "date" | "friends" | "family" | "solo_relax" | "late_night";

export type OnboardingTimeSlot =
  "morning" | "noon" | "afternoon" | "evening" | "late_night";

export type OnboardingAmenity =
  "quiet" | "view" | "parking" | "aircon" | "wifi" | "late_open";

export type OnboardingCompanion =
  "solo" | "close_friends" | "group" | "partner" | "family" | "colleagues";

export interface TasteProfile {
  vibes: TasteVibe[];
  priceLevel: TastePriceLevel | null;
  districts: string[];
  needs: OnboardingNeed[];
  timeSlots: OnboardingTimeSlot[];
  amenities: OnboardingAmenity[];
  companions: OnboardingCompanion[];
  updatedAt: string | null;
}
