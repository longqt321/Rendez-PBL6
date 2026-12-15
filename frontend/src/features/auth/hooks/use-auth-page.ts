import { useEffect } from "react"
import { useMe } from "@/features/profile/hooks/use-me"

export function useAuthPageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Rendez`
  }, [title])
}

export function defaultAuthenticatedPath(role?: string | null): string {
  return role === "admin" || role === "moderator" ? "/admin" : "/discover"
}

export function useAuthenticatedRedirect(next?: string | null): string | null {
  const { data: me } = useMe()
  return me ? (next ?? defaultAuthenticatedPath(me.role)) : null
}
