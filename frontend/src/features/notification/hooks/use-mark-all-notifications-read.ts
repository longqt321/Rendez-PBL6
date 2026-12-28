import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { markAllNotificationsRead } from "../api/mark-all-notifications-read"
import { notificationsQueryKey } from "./use-notifications"

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey })
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Không đánh dấu đã đọc được")
    },
  })
}
