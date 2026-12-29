import { useMutation, useQueryClient } from "@tanstack/react-query"
import { meQueryKey } from "@/features/profile/hooks/use-me"
import type { UserProfile } from "@/features/profile/types/profile"
import { updateTaste } from "../api/update-taste"
import type { TasteResponse, UpdateTasteInput } from "../types/taste"

export function useUpdateTaste() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateTasteInput) => updateTaste(input),
    onSuccess: (response: TasteResponse) => {
      queryClient.setQueryData<UserProfile>(meQueryKey, (previous) =>
        previous ? { ...previous, taste: response.taste } : previous,
      )
      void queryClient.invalidateQueries({ queryKey: ["recommended-places"] })
    },
  })
}
