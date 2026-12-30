import {
  collectionSummarySchema,
  collectionSchema,
} from "@/features/collections/types/collection.schema"
import { notificationSchema } from "@/features/notification/types/notification.schema"
import { placeReportSchema } from "@/features/places/types/place-report.schema"
import { placeSchema, placeSuggestionSchema } from "@/features/places/types/place.schema"
import { reviewSchema } from "@/features/places/types/review.schema"
import { userSuggestionsSchema, userProfileSchema } from "@/features/profile/types/profile.schema"
import { onboardingCompleteResponseSchema } from "@/features/onboarding/types/onboarding.schema"
import { commentSchema } from "@/features/social/types/comment.schema"
import { postSchema } from "@/features/social/types/post.schema"
import {
  adminOverviewSchema,
  adminPlaceSchema,
  adminReportSchema,
  adminUserSchema,
  appliedProposalSchema,
  createRoomResponseSchema,
  joinRoomResponseSchema,
  roomSchema,
} from "@rendez/schema"
import { z } from "zod"
import { pageSchema } from "@/types/api-schema"

export interface ApiContract {
  pattern: RegExp
  method?: string
  schema: z.ZodType
}

const suggestionsResponseSchema = z.object({
  suggestions: z.array(placeSuggestionSchema),
})

const mapPlacesResponseSchema = z.object({
  items: z.array(placeSchema),
  total: z.number(),
})

const mediaTicketSchema = z.object({
  uploadUrl: z.string(),
  publicUrl: z.string(),
  key: z.string(),
  expiresAt: z.string(),
  headers: z.record(z.string(), z.string()),
})

export const API_CONTRACTS: ApiContract[] = [
  { pattern: /^\/places\/suggestions$/, method: "GET", schema: suggestionsResponseSchema },
  { pattern: /^\/places\/recommended$/, method: "GET", schema: pageSchema(placeSchema) },
  { pattern: /^\/places\/map$/, method: "GET", schema: mapPlacesResponseSchema },
  { pattern: /^\/places\/saved$/, method: "GET", schema: pageSchema(placeSchema) },
  { pattern: /^\/places\/[^/]+\/reviews$/, method: "GET", schema: pageSchema(reviewSchema) },
  { pattern: /^\/places\/[^/]+\/reviews$/, method: "POST", schema: reviewSchema },
  { pattern: /^\/places\/[^/]+\/reports$/, method: "POST", schema: placeReportSchema },
  { pattern: /^\/places\/[^/]+\/posts$/, method: "GET", schema: pageSchema(postSchema) },
  { pattern: /^\/places\/[^/]+$/, method: "GET", schema: placeSchema },
  { pattern: /^\/places$/, method: "GET", schema: pageSchema(placeSchema) },

  { pattern: /^\/posts\/[^/]+\/comments$/, method: "GET", schema: pageSchema(commentSchema) },
  { pattern: /^\/posts\/[^/]+\/comments$/, method: "POST", schema: commentSchema },
  { pattern: /^\/posts\/[^/]+\/(place|like|save)$/, method: "PATCH", schema: postSchema },
  { pattern: /^\/posts\/[^/]+$/, method: "GET", schema: postSchema },
  { pattern: /^\/posts$/, method: "GET", schema: pageSchema(postSchema) },
  { pattern: /^\/posts$/, method: "POST", schema: postSchema },
  { pattern: /^\/comments\/[^/]+\/like$/, method: "PATCH", schema: commentSchema },

  { pattern: /^\/media$/, method: "POST", schema: mediaTicketSchema },

  { pattern: /^\/notifications\/[^/]+$/, method: "PATCH", schema: notificationSchema },
  { pattern: /^\/notifications$/, method: "GET", schema: pageSchema(notificationSchema) },
  { pattern: /^\/notifications$/, method: "PATCH", schema: z.array(notificationSchema) },

  { pattern: /^\/users$/, method: "GET", schema: pageSchema(userProfileSchema) },

  { pattern: /^\/users\/suggestions$/, method: "GET", schema: userSuggestionsSchema },
  { pattern: /^\/users\/[^/]+\/posts$/, method: "GET", schema: pageSchema(postSchema) },
  {
    pattern: /^\/users\/[^/]+\/collections$/,
    method: "GET",
    schema: pageSchema(collectionSummarySchema),
  },
  { pattern: /^\/users\/[^/]+\/follow$/, method: "POST", schema: userProfileSchema },
  { pattern: /^\/users\/[^/]+\/follow$/, method: "DELETE", schema: userProfileSchema },
  { pattern: /^\/users\/[^/]+$/, method: "GET", schema: userProfileSchema },
  { pattern: /^\/me$/, method: "GET", schema: userProfileSchema },
  { pattern: /^\/me$/, method: "PATCH", schema: userProfileSchema },
  {
    pattern: /^\/onboarding\/complete$/,
    method: "POST",
    schema: onboardingCompleteResponseSchema,
  },

  { pattern: /^\/collections\/[^/]+\/places$/, method: "PATCH", schema: collectionSchema },
  { pattern: /^\/collections\/[^/]+\/like$/, method: "POST", schema: collectionSchema },
  { pattern: /^\/collections\/[^/]+\/like$/, method: "DELETE", schema: collectionSchema },
  { pattern: /^\/collections\/[^/]+$/, method: "GET", schema: collectionSchema },
  { pattern: /^\/collections\/[^/]+$/, method: "PATCH", schema: collectionSchema },
  { pattern: /^\/collections$/, method: "GET", schema: pageSchema(collectionSummarySchema) },
  { pattern: /^\/collections$/, method: "POST", schema: collectionSchema },

  {
    pattern: /^\/rooms\/[^/]+\/proposals\/[^/]+\/apply$/,
    method: "POST",
    schema: appliedProposalSchema,
  },
  {
    pattern: /^\/rooms\/[^/]+\/proposals\/[^/]+\/dismiss$/,
    method: "POST",
    schema: roomSchema,
  },
  { pattern: /^\/rooms\/[^/]+\/join$/, method: "POST", schema: joinRoomResponseSchema },
  { pattern: /^\/rooms\/[^/]+\/proposals$/, method: "POST", schema: roomSchema },
  { pattern: /^\/rooms\/[^/]+\/members\/[^/]+$/, method: "DELETE", schema: roomSchema },
  {
    pattern: /^\/rooms\/active$/,
    method: "GET",
    schema: z.object({ room: roomSchema.nullable() }),
  },
  { pattern: /^\/rooms\/[^/]+$/, method: "GET", schema: roomSchema },
  { pattern: /^\/rooms$/, method: "POST", schema: createRoomResponseSchema },

  { pattern: /^\/admin\/overview$/, method: "GET", schema: adminOverviewSchema },
  { pattern: /^\/admin\/reports$/, method: "GET", schema: pageSchema(adminReportSchema) },
  { pattern: /^\/admin\/reports\/[^/]+$/, method: "PATCH", schema: adminReportSchema },
  { pattern: /^\/admin\/places$/, method: "GET", schema: pageSchema(adminPlaceSchema) },
  { pattern: /^\/admin\/places\/[^/]+$/, method: "PATCH", schema: adminPlaceSchema },
  { pattern: /^\/admin\/users$/, method: "GET", schema: pageSchema(adminUserSchema) },
  { pattern: /^\/admin\/users\/[^/]+$/, method: "PATCH", schema: adminUserSchema },
]

export function findContract(method: string, url: string): ApiContract | undefined {
  const path = url.split("?")[0]
  const upperMethod = method.toUpperCase()
  return API_CONTRACTS.find(
    (contract) =>
      contract.pattern.test(path) && (!contract.method || contract.method === upperMethod),
  )
}

export function checkApiContract(method: string, url: string, data: unknown): string | null {
  const contract = findContract(method, url)
  if (!contract) return null
  const result = contract.schema.safeParse(data)
  if (result.success) return null
  return result.error.issues[0]?.message ?? "dữ liệu không khớp schema"
}
