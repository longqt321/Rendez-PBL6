import { Link } from "react-router"
import { CalendarIcon, MapPinIcon } from "lucide-react"
import { SurfaceCard } from "@/components/layout/page-primitives"
import { CoverImage } from "@/components/shared/cover-image"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { formatCount, formatDate } from "@/lib/format"
import type { UserProfile } from "../types/profile"

interface ProfileIdentityCardProps {
  readonly profile: UserProfile
}

const STAT_ITEMS = [
  { key: "postCount", label: "Bài đăng" },
  { key: "followerCount", label: "Người theo dõi" },
  { key: "followingCount", label: "Đang theo dõi" },
] as const

export function ProfileIdentityCard({ profile }: ProfileIdentityCardProps) {
  return (
    <SurfaceCard padding="none" className="overflow-hidden">
      <CoverImage
        src={profile.coverUrl ?? undefined}
        fallbackVariant="profile-cover"
        height={112}
        className="w-full border-b border-border/70"
        alt={`Ảnh bìa của ${profile.name}`}
      />

      <div className="px-5 pb-5">
        <Avatar className="-mt-10 size-20 border-4 border-card bg-card shadow-(--shadow-raised)">
          {profile.avatarUrl && (
            <AvatarImage src={profile.avatarUrl} alt={`Ảnh đại diện của ${profile.name}`} />
          )}
          <AvatarFallback className="bg-accent text-lg font-bold text-accent-foreground">
            {profile.initials}
          </AvatarFallback>
        </Avatar>

        <div className="mt-3 min-w-0">
          <h1 className="font-display text-xl font-bold tracking-tight break-words">
            {profile.name}
          </h1>
          <p className="text-sm break-words text-muted-foreground">@{profile.handle}</p>
        </div>

        {profile.bio ? (
          <p className="mt-3 text-sm leading-relaxed break-words text-foreground/90">
            {profile.bio}
          </p>
        ) : null}

        <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
          {profile.location ? (
            <p className="flex items-center gap-1.5">
              <MapPinIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 break-words">{profile.location}</span>
            </p>
          ) : null}
          <p className="flex items-center gap-1.5">
            <CalendarIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Tham gia {formatDate(profile.joinedAt)}</span>
          </p>
        </div>

        <ul
          aria-label="Thống kê"
          className="mt-5 space-y-2.5 border-t border-border/60 pt-4 text-sm"
        >
          {STAT_ITEMS.map((item) => (
            <li key={item.key} className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{item.label}</span>
              <span className="font-display text-base font-bold tabular-nums">
                {formatCount(profile[item.key])}
              </span>
            </li>
          ))}
        </ul>

        <Button variant="outline" className="mt-5 w-full" render={<Link to="/settings" />}>
          Chỉnh sửa hồ sơ
        </Button>
      </div>
    </SurfaceCard>
  )
}
