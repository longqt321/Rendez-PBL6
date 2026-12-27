import { z } from "zod"
import { DANANG_DISTRICTS_CANONICAL } from "@rendez/schema"
import type { TasteProfile, TasteResponse } from "./taste"

export const tasteVibeSchema = z.enum([
  "cafe",
  "restaurant",
  "street-food",
  "bakery",
  "bar",
  "dessert",
  "entertainment",
])

export const tasteProfileSchema = z.object({
  vibes: z.array(tasteVibeSchema).max(10),
  priceLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  districts: z.array(z.enum(DANANG_DISTRICTS_CANONICAL)).max(6),
  updatedAt: z.string().nullable(),
}) satisfies z.ZodType<TasteProfile>

export const tasteResponseSchema = z.object({
  taste: tasteProfileSchema,
}) satisfies z.ZodType<TasteResponse>

export const updateTasteInputSchema = z.object({
  vibes: z.array(tasteVibeSchema).max(10).default([]),
  priceLevel: z
    .union([z.literal(1), z.literal(2), z.literal(3)])
    .nullable()
    .default(null),
  districts: z.array(z.enum(DANANG_DISTRICTS_CANONICAL)).max(6).default([]),
})
