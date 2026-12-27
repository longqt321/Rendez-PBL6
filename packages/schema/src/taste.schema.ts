import { z } from "zod";
import { DANANG_DISTRICTS_CANONICAL } from "./natural-query/constants";
import type { TasteProfile, TasteVibe } from "./types/taste";

export const TASTE_VIBES = [
  "cafe",
  "restaurant",
  "street-food",
  "bakery",
  "bar",
  "dessert",
  "entertainment",
] as const;

export const tasteVibeSchema = z.enum(
  TASTE_VIBES,
) satisfies z.ZodType<TasteVibe>;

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
  updatedAt: z.string().nullable(),
}) satisfies z.ZodType<TasteProfile>;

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
  })
  .strict();

export type UpdateTasteInput = z.infer<typeof updateTasteInputSchema>;
