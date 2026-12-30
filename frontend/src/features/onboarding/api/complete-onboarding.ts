import { api } from "@/lib/axios"
import type { OnboardingCompleteInput } from "../types/onboarding"

export async function completeOnboarding(input: OnboardingCompleteInput): Promise<void> {
  await api.post("/onboarding/complete", input)
}
