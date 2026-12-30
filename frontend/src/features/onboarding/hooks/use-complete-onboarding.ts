import { useMutation, useQueryClient } from "@tanstack/react-query"
import { meQueryKey } from "@/features/profile/hooks/use-me"
import type { UserProfile } from "@/features/profile/types/profile"
import { emitOnboardingComplete } from "@/lib/events"
import { completeOnboarding } from "../api/complete-onboarding"
import type { OnboardingCompleteInput } from "../types/onboarding"

export function useCompleteOnboarding() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: OnboardingCompleteInput) => completeOnboarding(input),
    onSuccess: (_data, input) => {
      queryClient.setQueryData<UserProfile>(meQueryKey, (previous) =>
        previous ? { ...previous, onboardingCompleted: true } : previous,
      )
      void queryClient.invalidateQueries({ queryKey: ["recommended-places"] })
      emitOnboardingComplete({
        vibes: input.vibes,
        priceLevel: input.priceLevel,
        districts: input.districts,
        needs: input.needs,
        timeSlots: input.timeSlots,
        amenities: input.amenities,
        companions: input.companions,
      })
    },
  })
}
