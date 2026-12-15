import { useLocation, useNavigate } from "react-router"
import type { MouseEvent } from "react"
import { Button } from "@/components/ui/button"
import { useMe } from "@/features/profile/hooks/use-me"
import { useSetFollow } from "@/features/profile/hooks/use-set-follow"
import { loginRedirectUrl } from "@/lib/axios"
import type { UserProfile } from "@rendez/schema"

interface FollowButtonProps {
  user: UserProfile
}

export function FollowButton({ user }: FollowButtonProps) {
  const setFollow = useSetFollow(user.handle)
  const navigate = useNavigate()
  const location = useLocation()
  const { data: me } = useMe()

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()

    if (!me) {
      void navigate(loginRedirectUrl(`${location.pathname}${location.search}`))
      return
    }

    setFollow.mutate({ followed: !user.followedByMe })
  }

  return (
    <Button
      size="sm"
      variant={user.followedByMe ? "outline" : "default"}
      onClick={handleClick}
      disabled={setFollow.isPending}
    >
      {user.followedByMe ? "Đang theo dõi" : "Theo dõi"}
    </Button>
  )
}
