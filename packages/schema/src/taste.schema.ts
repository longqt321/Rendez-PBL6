import { z } from "zod";
import { DANANG_DISTRICTS_CANONICAL } from "./natural-query/constants";
import type {
  OnboardingAmenity,
  OnboardingCompanion,
  OnboardingNeed,
  OnboardingTimeSlot,
  TasteProfile,
  TasteVibe,
} from "./types/taste";

export const TASTE_VIBES = [
  "cafe",
  "restaurant",
  "street-food",
  "bakery",
  "bar",
  "dessert",
  "entertainment",
] as const;

export const ONBOARDING_NEEDS = [
  "work_study",
  "date",
  "friends",
  "family",
  "solo_relax",
  "late_night",
] as const;

export const ONBOARDING_TIME_SLOTS = [
  "morning",
  "noon",
  "afternoon",
  "evening",
  "late_night",
] as const;

export const ONBOARDING_AMENITIES = [
  "quiet",
  "view",
  "parking",
  "aircon",
  "wifi",
  "late_open",
] as const;

export const ONBOARDING_COMPANIONS = [
  "solo",
  "close_friends",
  "group",
  "partner",
  "family",
  "colleagues",
] as const;

export const tasteVibeSchema = z.enum(
  TASTE_VIBES,
) satisfies z.ZodType<TasteVibe>;

export const onboardingNeedSchema = z.enum(
  ONBOARDING_NEEDS,
) satisfies z.ZodType<OnboardingNeed>;

export const onboardingTimeSlotSchema = z.enum(
  ONBOARDING_TIME_SLOTS,
) satisfies z.ZodType<OnboardingTimeSlot>;

export const onboardingAmenitySchema = z.enum(
  ONBOARDING_AMENITIES,
) satisfies z.ZodType<OnboardingAmenity>;

export const onboardingCompanionSchema = z.enum(
  ONBOARDING_COMPANIONS,
) satisfies z.ZodType<OnboardingCompanion>;

export const tastePriceLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

const districtSet = new Set<string>(DANANG_DISTRICTS_CANONICAL);

export const tasteDistrictSchema = z
  .string()
  .refine((value) => districtSet.has(value), {
    message: "Quận/huyện không hợp lệ",
  });

function uniqueArray<T>(values: T[]): boolean {
  return new Set(values).size === values.length;
}

export const tasteProfileSchema = z.object({
  vibes: z
    .array(tasteVibeSchema)
    .max(10)
    .refine(uniqueArray, { message: "Vibes bị trùng" }),
  priceLevel: tastePriceLevelSchema.nullable(),
  districts: z
    .array(tasteDistrictSchema)
    .max(6)
    .refine(uniqueArray, { message: "Quận/huyện bị trùng" }),
  needs: z
    .array(onboardingNeedSchema)
    .max(4)
    .refine(uniqueArray, { message: "Nhu cầu bị trùng" })
    .default([]),
  timeSlots: z
    .array(onboardingTimeSlotSchema)
    .max(5)
    .refine(uniqueArray, { message: "Khung giờ bị trùng" })
    .default([]),
  amenities: z
    .array(onboardingAmenitySchema)
    .max(6)
    .refine(uniqueArray, { message: "Tiện ích bị trùng" })
    .default([]),
  companions: z
    .array(onboardingCompanionSchema)
    .max(3)
    .refine(uniqueArray, { message: "Bạn đồng hành bị trùng" })
    .default([]),
  updatedAt: z.string().nullable(),
}) satisfies z.ZodType<TasteProfile, unknown>;

export const updateTasteInputSchema = z
  .object({
    vibes: z
      .array(tasteVibeSchema)
      .max(10)
      .refine(uniqueArray, { message: "Vibes bị trùng" })
      .optional(),
    priceLevel: tastePriceLevelSchema.nullable().optional(),
    districts: z
      .array(tasteDistrictSchema)
      .max(6)
      .refine(uniqueArray, { message: "Quận/huyện bị trùng" })
      .optional(),
    needs: z
      .array(onboardingNeedSchema)
      .max(4)
      .refine(uniqueArray, { message: "Nhu cầu bị trùng" })
      .optional(),
    timeSlots: z
      .array(onboardingTimeSlotSchema)
      .max(5)
      .refine(uniqueArray, { message: "Khung giờ bị trùng" })
      .optional(),
    amenities: z
      .array(onboardingAmenitySchema)
      .max(6)
      .refine(uniqueArray, { message: "Tiện ích bị trùng" })
      .optional(),
    companions: z
      .array(onboardingCompanionSchema)
      .max(3)
      .refine(uniqueArray, { message: "Bạn đồng hành bị trùng" })
      .optional(),
  })
  .strict();

export const onboardingCompleteInputSchema = z
  .object({
    vibes: z
      .array(tasteVibeSchema)
      .min(3, { message: "Chọn ít nhất 3 gu" })
      .max(10)
      .refine(uniqueArray, { message: "Vibes bị trùng" }),
    priceLevel: tastePriceLevelSchema,
    districts: z
      .array(tasteDistrictSchema)
      .max(6)
      .refine(uniqueArray, { message: "Quận/huyện bị trùng" })
      .default([]),
    needs: z
      .array(onboardingNeedSchema)
      .min(1, { message: "Chọn ít nhất 1 nhu cầu" })
      .max(4)
      .refine(uniqueArray, { message: "Nhu cầu bị trùng" }),
    timeSlots: z
      .array(onboardingTimeSlotSchema)
      .min(1, { message: "Chọn ít nhất 1 khung giờ" })
      .max(5)
      .refine(uniqueArray, { message: "Khung giờ bị trùng" }),
    amenities: z
      .array(onboardingAmenitySchema)
      .max(6)
      .refine(uniqueArray, { message: "Tiện ích bị trùng" })
      .default([]),
    companions: z
      .array(onboardingCompanionSchema)
      .min(1, { message: "Chọn ít nhất 1 bạn đồng hành" })
      .max(3)
      .refine(uniqueArray, { message: "Bạn đồng hành bị trùng" }),
  })
  .strict();

export type UpdateTasteInput = z.infer<typeof updateTasteInputSchema>;
export type OnboardingCompleteInput = z.infer<
  typeof onboardingCompleteInputSchema
>;
export type { TasteVibe };
