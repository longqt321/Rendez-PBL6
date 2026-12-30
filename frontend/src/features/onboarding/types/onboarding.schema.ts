import { z } from "zod"

export { onboardingCompleteInputSchema } from "@rendez/schema"

export const onboardingCompleteResponseSchema = z.object({
  onboardingCompleted: z.literal(true),
})
