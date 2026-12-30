import { useEffect, useState } from "react"
import type { UserProfile } from "@/features/profile/types/profile"
import { useMe } from "@/features/profile/hooks/use-me"
import { safeRedirectPath } from "../lib/safe-redirect"

export function useAuthPageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Rendez`
  }, [title])
}

export function defaultAuthenticatedPath(role?: string | null, onboardingCompleted = true): string {
  if (!onboardingCompleted) return "/onboarding"
  return role === "admin" || role === "moderator" ? "/admin" : "/discover"
}

export function onboardingRedirectPath(next?: string | null): string {
  const safeNext = safeRedirectPath(next)
  return safeNext ? `/onboarding?next=${encodeURIComponent(safeNext)}` : "/onboarding"
}

export function authenticatedDestination(
  profile: Pick<UserProfile, "role" | "onboardingCompleted">,
  next?: string | null,
): string {
  if (profile.onboardingCompleted === false) return onboardingRedirectPath(next)
  return (
    safeRedirectPath(next) ?? defaultAuthenticatedPath(profile.role, profile.onboardingCompleted)
  )
}

export function useAuthenticatedRedirect(next?: string | null): string | null {
  const { data: me } = useMe()
  const [initialNext] = useState(next)
  if (!me) return null
  return authenticatedDestination(me, initialNext)
}
