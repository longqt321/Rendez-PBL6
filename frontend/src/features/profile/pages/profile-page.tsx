import { PageContainer } from "@/components/layout/page-primitives"
import { ErrorState } from "@/components/shared/error-state"
import { Skeleton } from "@/components/ui/skeleton"
import { ProfileIdentityCard } from "../components/profile-identity-card"
import { ProfileTabs } from "../components/profile-tabs"
import { useMe } from "../hooks/use-me"

export function ProfilePage() {
  const { data: profile, isPending, isError, refetch } = useMe()

  if (isPending) {
    return (
      <PageContainer size="wide">
        <h1 className="sr-only">Trang cá nhân</h1>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-8">
          <div className="overflow-hidden rounded-surface border border-border/80 bg-card">
            <Skeleton className="h-28 w-full rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="size-20 rounded-full" />
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <div className="space-y-2 pt-2">
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-full" />
              </div>
              <Skeleton className="h-8 w-full" />
            </div>
          </div>
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-8 w-28" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-60 w-full rounded-surface" />
              ))}
            </div>
          </div>
        </div>
      </PageContainer>
    )
  }

  if (isError || !profile) {
    return (
      <PageContainer size="narrow" className="py-20">
        <h1 className="sr-only">Trang cá nhân</h1>
        <ErrorState title="Không tải được hồ sơ" onRetry={() => void refetch()} />
      </PageContainer>
    )
  }

  return (
    <PageContainer size="wide">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ProfileIdentityCard profile={profile} />
        </aside>
        <section aria-label="Nội dung hồ sơ" className="min-w-0">
          <ProfileTabs profile={profile} />
        </section>
      </div>
    </PageContainer>
  )
}
