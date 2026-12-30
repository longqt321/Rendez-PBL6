import { parseAsStringLiteral, useQueryState } from "nuqs"
import { LockIcon } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useProfilePosts } from "../hooks/use-profile-posts"
import type { ProfileTab, UserProfile } from "../types/profile"
import { ProfileCollectionGrid } from "./profile-collection-grid"
import { ProfilePostGrid } from "./profile-post-grid"

interface ProfileTabsProps {
  readonly profile: UserProfile
}

const POST_TABS: ProfileTab[] = ["posts", "pinned", "saved"]
const TAB_VALUES = ["posts", "pinned", "saved", "collections"] as const
type TabValue = (typeof TAB_VALUES)[number]

export function ProfileTabs({ profile }: ProfileTabsProps) {
  const [rawTab, setRawTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TAB_VALUES).withDefault("posts").withOptions({ history: "replace" }),
  )
  const tab: TabValue = rawTab !== "saved" || profile.isMe ? rawTab : "posts"

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        const next = String(value) as TabValue
        void setRawTab(next === "posts" ? null : next)
      }}
    >
      <TabsList>
        <TabsTrigger value="posts">Bài đăng</TabsTrigger>
        {profile.isMe && <TabsTrigger value="pinned">Đã ghim</TabsTrigger>}
        {profile.isMe && <TabsTrigger value="saved">Đã lưu</TabsTrigger>}
        <TabsTrigger value="collections">Bộ sưu tập</TabsTrigger>
      </TabsList>

      {POST_TABS.map((value) => (
        <TabsContent key={value} value={value} className="mt-4">
          <ProfileTabContent profile={profile} tab={value} />
        </TabsContent>
      ))}

      <TabsContent value="collections" className="mt-4">
        {profile.privateProfile && !profile.isMe ? (
          <PrivateProfileNotice />
        ) : (
          <ProfileCollectionGrid handle={profile.handle} isMe={profile.isMe} />
        )}
      </TabsContent>
    </Tabs>
  )
}

function PrivateProfileNotice() {
  return (
    <Empty className="mt-2">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LockIcon />
        </EmptyMedia>
        <EmptyTitle>Hồ sơ riêng tư</EmptyTitle>
        <EmptyDescription>
          Hồ sơ này để riêng tư. Chỉ chủ tài khoản xem được bài viết và bộ sưu tập.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

function ProfileTabContent({ profile, tab }: Readonly<{ profile: UserProfile; tab: ProfileTab }>) {
  if (profile.privateProfile && !profile.isMe) return <PrivateProfileNotice />
  return <ProfileTabContentInner profile={profile} tab={tab} />
}

function ProfileTabContentInner({
  profile,
  tab,
}: Readonly<{ profile: UserProfile; tab: ProfileTab }>) {
  const { data, isPending, isError, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useProfilePosts(profile.handle, tab)
  const posts = data?.pages.flatMap((page) => page.items) ?? []

  const copy = {
    posts: {
      title: "Chưa có bài đăng nào",
      description: "Người này chưa đăng bài.",
    },
    pinned: {
      title: "Chưa ghim bài nào",
      description: "Ghim bài để nó luôn ở đầu trang.",
    },
    saved: {
      title: "Chưa lưu bài nào",
      description: "Bài bạn lưu sẽ ở đây. Chỉ bạn thấy.",
    },
  }[tab]

  return (
    <ProfilePostGrid
      posts={posts}
      isPending={isPending}
      isError={isError}
      onRetry={() => {
        refetch().catch(() => {})
      }}
      emptyTitle={copy.title}
      emptyDescription={copy.description}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={() => {
        fetchNextPage().catch(() => {})
      }}
    />
  )
}
