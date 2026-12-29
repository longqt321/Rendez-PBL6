import { useMutation, useQueryClient } from "@tanstack/react-query"
import { meQueryKey } from "@/features/profile/hooks/use-me"
import { login, type LoginInput } from "../api/session"

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
    onSuccess: (profile) => {
      queryClient.setQueryData(meQueryKey, profile)
      void queryClient.invalidateQueries()
    },
  })
}
