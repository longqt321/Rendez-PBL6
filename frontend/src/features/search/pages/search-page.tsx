import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { parseNaturalFilterQuery, removeChipFromQuery } from "@rendez/schema"
import { CompassIcon, MapIcon, SearchIcon, XIcon } from "lucide-react"
import { parseAsString, useQueryState } from "nuqs"
import { PageContainer, PageHeader } from "@/components/layout/page-primitives"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DidYouMean } from "@/features/places/components/did-you-mean"
import { useDiscoverPlaces } from "@/features/places/hooks/use-discover-places"
import { useMe } from "@/features/profile/hooks/use-me"
import { usePosts } from "@/features/social/hooks/use-posts"
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll"
import {
  SearchPeopleTabContent,
  SearchPlacesTabContent,
  SearchPostsTabContent,
} from "../components/search-tab-panels"
import { useUserSuggestions } from "../hooks/use-user-suggestions"
import { useUsersSearch } from "../hooks/use-users-search"

const RECENT_SEARCH_KEY = "rendez_recent_searches"
const POPULAR_SEARCHES = ["Mì Quảng", "Bánh xèo", "Cà phê", "Hải sản", "Quán bar"]

function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, 8)
      : []
  } catch {
    return []
  }
}

function rememberSearch(query: string): void {
  try {
    const current = readRecentSearches().filter(
      (item) => item.toLowerCase() !== query.toLowerCase(),
    )
    window.localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify([query, ...current].slice(0, 8)))
  } catch {
    return
  }
}

function SearchLanding() {
  const navigate = useNavigate()
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches())
  const [draft, setDraft] = useState("")

  function submit(value: string) {
    const next = value.trim()
    if (!next) return
    void navigate(`/search?q=${encodeURIComponent(next)}`)
  }

  return (
    <PageContainer size="narrow" className="py-8">
      <PageHeader
        title="Tìm kiếm"
        description="Tìm quán ăn, cà phê, món ăn hoặc người dùng tại Đà Nẵng."
      />
      <form
        className="mt-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          submit(draft)
        }}
      >
        <label htmlFor="search-landing-input" className="sr-only">
          Từ khoá tìm kiếm
        </label>
        <input
          id="search-landing-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ví dụ: cà phê sân vườn Hải Châu"
          className="h-11 flex-1 rounded-control border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button
          type="submit"
          className="inline-flex h-11 items-center gap-1.5 rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          <SearchIcon className="size-4" aria-hidden="true" />
          Tìm
        </button>
      </form>

      {recent.length > 0 ? (
        <section className="mt-8" aria-label="Tìm kiếm gần đây">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Tìm gần đây</h2>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                try {
                  window.localStorage.removeItem(RECENT_SEARCH_KEY)
                } catch {
                  return
                }
                setRecent([])
              }}
            >
              Xoá lịch sử
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {recent.map((term) => (
              <Link
                key={term}
                to={`/search?q=${encodeURIComponent(term)}`}
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                {term}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-8" aria-label="Tìm kiếm phổ biến">
        <h2 className="text-sm font-semibold">Tìm phổ biến</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {POPULAR_SEARCHES.map((term) => (
            <Link
              key={term}
              to={`/search?q=${encodeURIComponent(term)}`}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              {term}
            </Link>
          ))}
        </div>
      </section>
    </PageContainer>
  )
}

export function SearchPage() {
  const [rawQuery] = useQueryState("q", parseAsString.withDefault(""))
  const query = rawQuery.trim()

  if (query.length === 0) return <SearchLanding />

  return <SearchResults query={query} />
}

function SearchResults({ query }: Readonly<{ query: string }>) {
  const location = useLocation()
  const navigate = useNavigate()
  const [, setRawQuery] = useQueryState("q", parseAsString.withDefault(""))

  useEffect(() => {
    rememberSearch(query)
  }, [query])
  const {
    data: placesData,
    isPending: placesPending,
    isError: placesError,
    refetch: refetchPlaces,
    hasNextPage: placesHasNextPage,
    isFetchingNextPage: placesFetchingNext,
    fetchNextPage: fetchNextPlaces,
  } = useDiscoverPlaces({
    category: "all",
    query,
  })
  const placesSentinelRef = useInfiniteScroll({
    hasNextPage: placesHasNextPage,
    isFetchingNextPage: placesFetchingNext,
    fetchNextPage: fetchNextPlaces,
  })

  const {
    posts: allPosts,
    isPending: postsPending,
    isError: postsError,
    refetch: refetchPosts,
    hasNextPage: postsHasNextPage,
    isFetchingNextPage: postsFetchingNext,
    fetchNextPage: fetchNextPosts,
  } = usePosts({ filter: "all", q: query })
  const postsSentinelRef = useInfiniteScroll({
    hasNextPage: postsHasNextPage,
    isFetchingNextPage: postsFetchingNext,
    fetchNextPage: fetchNextPosts,
  })
  const { data: me } = useMe()
  const {
    data: peopleData,
    isPending: peoplePending,
    isError: peopleError,
    refetch: refetchPeople,
    hasNextPage: peopleHasNextPage,
    isFetchingNextPage: peopleFetchingNext,
    fetchNextPage: fetchNextPeople,
  } = useUsersSearch(query)
  const peopleSentinelRef = useInfiniteScroll({
    hasNextPage: peopleHasNextPage,
    isFetchingNextPage: peopleFetchingNext,
    fetchNextPage: fetchNextPeople,
  })
  const { data: suggestions } = useUserSuggestions()

  const parsedQuery = parseNaturalFilterQuery(query)
  const places = placesData?.pages.flatMap((page) => page.items) ?? []
  const placesTotal = placesData?.pages[0]?.meta?.totalResults ?? places.length
  const peopleTotal =
    peopleData?.pages[0]?.meta?.totalResults ??
    peopleData?.pages.flatMap((page) => page.items).length ??
    0
  const didYouMean = placesData?.pages[0]?.meta?.didYouMean

  function removeChip(chip: (typeof parsedQuery.chips)[number]) {
    const nextQuery = removeChipFromQuery(query, chip)
    void setRawQuery(nextQuery.trim() || null)
  }

  function clearParsedFilters() {
    let nextQuery = query
    for (const chip of parsedQuery.chips) nextQuery = removeChipFromQuery(nextQuery, chip)
    void setRawQuery(nextQuery.trim() || null)
  }
  const posts = allPosts
  const people = peopleData?.pages.flatMap((page) => page.items) ?? []

  return (
    <PageContainer size="wide">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={`Kết quả cho “${query}”`} />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            render={<Link to={`/discover?q=${encodeURIComponent(query)}`} />}
          >
            <CompassIcon className="size-3.5 text-primary" aria-hidden="true" />
            Mở trong Khám phá
          </Button>
          <Button
            size="sm"
            variant="outline"
            render={<Link to={`/map?q=${encodeURIComponent(query)}`} />}
          >
            <MapIcon className="size-3.5 text-primary" aria-hidden="true" />
            Xem trên Bản đồ
          </Button>
        </div>
      </div>

      {parsedQuery.chips.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Đã áp dụng lọc tự động:</span>
          {parsedQuery.chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => removeChip(chip)}
              aria-label={`Bỏ lọc ${chip.label}`}
              className={
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors " +
                (chip.kind === "exclude"
                  ? "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20"
                  : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20")
              }
            >
              {chip.label}
              <XIcon className="size-3" aria-hidden="true" />
            </button>
          ))}
          <Button type="button" variant="ghost" size="xs" onClick={clearParsedFilters}>
            Bỏ tất cả lọc
          </Button>
        </div>
      ) : null}

      <DidYouMean
        suggestion={didYouMean}
        onSelect={(value) => {
          void navigate(`/search?q=${encodeURIComponent(value)}`)
        }}
      />

      <Tabs defaultValue="places" className="mt-4">
        <TabsList>
          <TabsTrigger value="places" className="gap-1.5">
            Địa điểm
            <Badge variant="secondary" className="px-1.5 py-0 text-xs tabular-nums">
              {placesTotal}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="posts" className="gap-1.5">
            Bài đăng
            <Badge variant="secondary" className="px-1.5 py-0 text-xs tabular-nums">
              {posts.length}
              {postsHasNextPage ? "+" : ""}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="people" className="gap-1.5">
            Người
            <Badge variant="secondary" className="px-1.5 py-0 text-xs tabular-nums">
              {peopleTotal}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="places" className="mt-5">
          <SearchPlacesTabContent
            placesPending={placesPending}
            placesError={placesError}
            places={places}
            onRetry={() => {
              refetchPlaces().catch(() => {})
            }}
            sentinelRef={placesSentinelRef}
            hasNextPage={placesHasNextPage}
            isFetchingNextPage={placesFetchingNext}
            onFetchNextPage={fetchNextPlaces}
          />
        </TabsContent>

        <TabsContent value="posts" className="mt-5">
          <SearchPostsTabContent
            postsPending={postsPending}
            postsError={postsError}
            posts={posts}
            onRetry={() => {
              refetchPosts().catch(() => {})
            }}
            sentinelRef={postsSentinelRef}
            hasNextPage={postsHasNextPage}
            isFetchingNextPage={postsFetchingNext}
            onFetchNextPage={fetchNextPosts}
          />
        </TabsContent>

        <TabsContent value="people" className="mt-5">
          <SearchPeopleTabContent
            peoplePending={peoplePending}
            peopleError={peopleError}
            people={people}
            onRetry={() => {
              refetchPeople().catch(() => {})
            }}
            me={me}
            suggestionsLength={suggestions?.length ?? 0}
            locationString={`${location.pathname}${location.search}`}
            sentinelRef={peopleSentinelRef}
            hasNextPage={peopleHasNextPage}
            isFetchingNextPage={peopleFetchingNext}
            onFetchNextPage={fetchNextPeople}
          />
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
