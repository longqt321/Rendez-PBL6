import { useEffect, useState } from "react"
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
  const [initialNext] = useState(next)
  if (!me) return null
  return initialNext ?? defaultAuthenticatedPath(me.role)
}
