import { z } from "zod";

export const cityLandmarkSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  district: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  sortOrder: z.number().int(),
});
export type CityLandmark = z.infer<typeof cityLandmarkSchema>;

export const syncedLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().positive(),
  updatedAt: z.string(),
});
export type SyncedLocation = z.infer<typeof syncedLocationSchema>;

export const upsertSyncedLocationInputSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z
    .number()
    .positive()
    .max(5000, "Độ chính xác GPS chưa đủ tốt (<= 5000m)"),
});
export type UpsertSyncedLocationInput = z.infer<
  typeof upsertSyncedLocationInputSchema
>;
