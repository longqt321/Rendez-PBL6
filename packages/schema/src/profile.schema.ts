import { z } from "zod";
import {
  MAX_PROFILE_BIO_LENGTH,
  MAX_PROFILE_LOCATION_LENGTH,
  MAX_PROFILE_NAME_LENGTH,
} from "./constants";
import { MAX_POST_IMAGE_URL_LENGTH } from "./post-images";
import { tasteProfileSchema } from "./taste.schema";
import type { UserProfile, UserRole } from "./types/profile";

export const userRoleSchema = z.enum([
  "user",
  "moderator",
  "admin",
]) satisfies z.ZodType<UserRole>;

export const userProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  handle: z.string(),
  initials: z.string(),
  bio: z.string(),
  location: z.string(),

  avatarUrl: z.string().nullable(),

  coverUrl: z.string().nullable(),
  joinedAt: z.string(),
  postCount: z.number(),
  followerCount: z.number(),
  followingCount: z.number(),
  followedByMe: z.boolean(),
  isMe: z.boolean(),
  privateProfile: z.boolean(),
  role: userRoleSchema.optional(),
  taste: tasteProfileSchema.optional(),
}) satisfies z.ZodType<UserProfile>;

export const updateMeInputSchema = z
  .object({
    name: z.string().trim().min(2).max(MAX_PROFILE_NAME_LENGTH).optional(),
    bio: z.string().max(MAX_PROFILE_BIO_LENGTH).optional(),
    location: z.string().trim().max(MAX_PROFILE_LOCATION_LENGTH).optional(),
    privateProfile: z.boolean().optional(),

    avatarUrl: z.string().max(MAX_POST_IMAGE_URL_LENGTH).nullable().optional(),
    coverUrl: z.string().max(MAX_POST_IMAGE_URL_LENGTH).nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Cần ít nhất một trường cần cập nhật",
  });

export const userSuggestionSchema = z.object({
  user: userProfileSchema,
  reason: z.string(),
});

export const userSuggestionsSchema = z.object({
  items: z.array(userSuggestionSchema).max(5),
});

export type UpdateMeInput = z.infer<typeof updateMeInputSchema>;
