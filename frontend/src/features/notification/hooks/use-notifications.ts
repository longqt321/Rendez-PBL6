import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useMe } from "@/features/profile/hooks/use-me"
import { getNotifications } from "../api/get-notifications"

export const notificationsQueryKey = ["notifications"] as const

export function useNotifications() {
  const { data: me } = useMe()
  const query = useInfiniteQuery({
    queryKey: [...notificationsQueryKey, "list"],
    queryFn: ({ pageParam, signal }) => getNotifications(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next,
    placeholderData: keepPreviousData,
    enabled: Boolean(me),

    refetchInterval: me ? 60_000 : false,
  })

  return {
    ...query,
    notifications: query.data?.pages.flatMap((page) => page.items) ?? [],
  }
}

export function useUnreadNotificationCount() {
  const { data: me } = useMe()
  return useQuery({
    queryKey: [...notificationsQueryKey, "unread-count"],
    queryFn: async ({ signal }) => {
      let cursor: string | null = null
      let count = 0
      do {
        const page = await getNotifications(cursor, signal)
        count += page.items.filter((notification) => !notification.read).length
        cursor = page.next
      } while (cursor)
      return count
    },
    enabled: Boolean(me),

    refetchInterval: me ? 60_000 : false,
  })
}
