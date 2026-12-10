import type { Review } from "../types/review"
import { useEffect, useMemo, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Link, useParams } from "react-router"
import { getOpeningHoursDetail, type ReviewTier } from "@rendez/schema"
import {
  CameraIcon,
  FlagIcon,
  FolderPlusIcon,
  MapPinIcon,
  MessageCircleIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  PageContainer,
  SplitLayout,
  SplitMain,
  StickyAside,
  SurfaceCard,
} from "@/components/layout/page-primitives"
import { ErrorState } from "@/components/shared/error-state"
import { ImageLightbox } from "@/components/shared/image-lightbox"
import { SectionHeading } from "@/components/shared/section-heading"
import { ShareButton } from "@/components/shared/share-button"
import { SendToFriendDialog } from "@/features/messages/components/send-to-friend-dialog"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SaveToCollectionDialog } from "@/features/collections/components/save-to-collection-dialog"
import { useMe } from "@/features/profile/hooks/use-me"
import { useRooms } from "@/features/rooms/hooks/use-rooms"
import type { Room } from "@/features/rooms/types/room"
import { api, isNotFoundError } from "@/lib/axios"
import { emitPlaceShare } from "@/lib/events"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { CheckInDialog } from "../components/check-in-dialog"
import { PlaceCard } from "../components/place-card"
import { PlaceDetailHero } from "../components/place-detail-hero"
import { PlaceMiniMap } from "../components/place-mini-map"
import {
  PostsTabContent,
  ReviewTrigger,
  ReviewsListContent,
} from "../components/place-detail-sections"
import { ReportPlaceDialog } from "../components/report-place-dialog"
import { ReviewDeleteDialog } from "../components/review-delete-dialog"
import { PlaceMediaTabs } from "../components/place-media-tabs"
import { PlaceTierSummary } from "../components/place-tier-summary"
import { useSimilarPlaces } from "../hooks/use-similar-places"
import { usePlace } from "../hooks/use-place"
import { usePlaceMedia } from "../hooks/use-place-media"
import { usePlacePosts } from "../hooks/use-place-posts"
import { usePlaceReviews } from "../hooks/use-place-reviews"
import { isOpenNow } from "../lib/opening-hours"
import { GUEST_SCOPE, recordPlaceView } from "../lib/recently-viewed"

export function PlaceDetailPage() {
  const { id } = useParams()
  const placeId = id ?? ""
  const { data: place, isPending, isError, error, refetch } = usePlace(placeId)
  const {
    data: postsData,
    isPending: postsPending,
    isError: postsError,
    refetch: refetchPosts,
  } = usePlacePosts(placeId)
  const posts = postsData?.pages.flatMap((page) => page.items) ?? []
  const {
    data: reviews,
    isPending: reviewsPending,
    isError: reviewsError,
    refetch: refetchReviews,
  } = usePlaceReviews(placeId)
  const { data: me, isPending: mePending } = useMe()
  const { activeCode, getRoom, storeRoom } = useRooms()
  const activeRoom = activeCode ? getRoom(activeCode) : undefined
  const proposeToRoomMutation = useMutation({
    mutationFn: async (targetPlaceId: string) => {
      const { data } = await api.post<Room>(`/rooms/${activeCode}/candidates`, {
        placeId: targetPlaceId,
      })
      return data
    },
    onSuccess: (data) => {
      storeRoom(data)
      toast.success(`Đã đề xuất “${place?.name ?? "địa điểm"}” vào phòng ${activeCode}`)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Không đề xuất được vào phòng nhóm")
    },
  })

  const similarQuery = useSimilarPlaces(placeId, { enabled: place !== undefined })
  const similarPlaces = (similarQuery.data ?? []).filter((item) => item.id !== placeId).slice(0, 6)

  useEffect(() => {
    if (mePending) return
    if (place?.id !== undefined) recordPlaceView(place.id, me?.id ?? GUEST_SCOPE)
  }, [place?.id, me?.id, mePending])

  const [editingReview, setEditingReview] = useState<Review | null>(null)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [selectedTier, setSelectedTier] = useState<ReviewTier | null>(null)
  const [deletingReview, setDeletingReview] = useState<Review | null>(null)
  const [shareFriendOpen, setShareFriendOpen] = useState(false)
  const [heroLightboxIndex, setHeroLightboxIndex] = useState<number | null>(null)
  const { data: placeMedia = [] } = usePlaceMedia(placeId)
  const myReview = reviews?.find((review) => review.isMine) ?? null
  const reviewFormVisible = showReviewForm || editingReview !== null

  const openingHours = place?.openingHours
  const openingDetail = useMemo(
    () => (openingHours ? getOpeningHoursDetail(openingHours) : null),
    [openingHours],
  )

  function closeReviewForm() {
    setEditingReview(null)
    setShowReviewForm(false)
  }

  if (isPending) {
    return (
      <PageContainer size="default">
        <h1 className="sr-only">Chi tiết địa điểm</h1>
        <div className="flex items-center justify-center py-24">
          <Spinner className="size-6" aria-label="Đang tải thông tin địa điểm" />
        </div>
      </PageContainer>
    )
  }

  if (isError || !place) {
    const notFound = isNotFoundError(error) || (!isError && !place)
    return (
      <PageContainer size="narrow" className="py-20">
        <h1 className="sr-only">{notFound ? "Không tìm thấy địa điểm" : "Lỗi tải địa điểm"}</h1>
        <ErrorState
          icon={<MapPinIcon />}
          title={notFound ? "Không tìm thấy địa điểm" : "Không tải được địa điểm"}
          description={notFound ? "Địa điểm này chưa được đăng hoặc không tồn tại." : undefined}
          onRetry={notFound ? undefined : () => void refetch()}
        >
          {notFound ? (
            <Button render={<Link to="/discover" />}>Về trang Khám phá</Button>
          ) : undefined}
        </ErrorState>
      </PageContainer>
    )
  }

  const openState = isOpenNow(place.openingHours ?? null)
  const heroGalleryUrls = [
    ...(place.imageUrl ? [place.imageUrl] : []),
    ...placeMedia.map((m) => m.url).filter((url) => url !== place.imageUrl),
  ]
  const isInActiveRoom = Boolean(activeRoom?.candidates.some((c) => c.placeId === place.id))

  return (
    <PageContainer size="wide">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/discover" />}>Khám phá</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{place.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PlaceDetailHero
        place={place}
        heroGalleryUrls={heroGalleryUrls}
        openState={openState}
        openingDetail={openingDetail}
        activeCode={activeCode}
        isInActiveRoom={isInActiveRoom}
        isProposingToRoom={proposeToRoomMutation.isPending}
        onProposeToRoom={() => proposeToRoomMutation.mutate(place.id)}
        onOpenLightbox={setHeroLightboxIndex}
        onOpenShareFriend={() => setShareFriendOpen(true)}
      />

      {place.status === "closed" ? (
        <Alert variant="destructive" className="mt-4 border-destructive/40 bg-destructive/5">
          <AlertTitle className="font-semibold">Địa điểm này đã ngừng hoạt động</AlertTitle>
          <AlertDescription className="text-xs">
            Quán đã được xác nhận đóng cửa nên không còn xuất hiện trong mục Khám phá và Gợi ý. Bạn
            vẫn có thể xem lại đánh giá cũ hoặc tham khảo các quán tương tự đang mở bên dưới.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* 2-Column Editorial Split Layout */}
      <SplitLayout ratio="8-4" gap="lg" className="mt-8">
        <SplitMain span={8} className="space-y-6">
          <PlaceMediaTabs placeId={placeId} placeName={place.name} canUpload={Boolean(me)} />

          <PlaceTierSummary
            summary={place.tierSummary}
            topDishes={place.topRecommendedDishes}
            reviews={reviews}
            selectedTier={selectedTier}
            onSelectTier={setSelectedTier}
          />

          <Tabs defaultValue="reviews">
            <TabsList>
              <TabsTrigger value="reviews">
                Đánh giá{reviews && reviews.length > 0 ? ` (${reviews.length})` : ""}
              </TabsTrigger>
              <TabsTrigger value="posts">
                Bài đăng check-in{posts.length > 0 ? ` (${posts.length})` : ""}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="reviews" className="mt-4">
              <div className="flex flex-col gap-4">
                <ReviewTrigger
                  reviewFormVisible={reviewFormVisible}
                  myReview={myReview}
                  editingReview={editingReview}
                  placeId={placeId}
                  authorInitials={me?.initials ?? "Tôi"}
                  suggestedDishes={(place.topRecommendedDishes ?? []).map((d) => d.dishName)}
                  closeReviewForm={closeReviewForm}
                  setEditingReview={setEditingReview}
                  setShowReviewForm={setShowReviewForm}
                />
                <ReviewsListContent
                  reviewsPending={reviewsPending}
                  reviewsError={reviewsError}
                  reviews={selectedTier ? reviews?.filter((r) => r.tier === selectedTier) : reviews}
                  refetchReviews={refetchReviews}
                  setEditingReview={setEditingReview}
                  setDeletingReview={setDeletingReview}
                />
              </div>
            </TabsContent>

            <TabsContent value="posts" className="mt-4">
              <PostsTabContent
                postsPending={postsPending}
                postsError={postsError}
                posts={posts}
                refetchPosts={refetchPosts}
              />
            </TabsContent>
          </Tabs>
        </SplitMain>

        {/* Cột phải Sticky: Luôn hiển thị Hành động & Bản đồ vị trí */}
        <StickyAside span={4} className="space-y-5">
          <SurfaceCard className="space-y-3">
            <SectionHeading>Tương tác tại địa điểm</SectionHeading>
            <div className="flex flex-col gap-2">
              <CheckInDialog place={place}>
                <Button className="w-full justify-center">
                  <CameraIcon />
                  Đăng bài check-in tại đây
                </Button>
              </CheckInDialog>

              <SaveToCollectionDialog placeId={placeId} placeName={place.name}>
                <Button variant="outline" className="w-full justify-center">
                  <FolderPlusIcon />
                  Lưu vào bộ sưu tập
                </Button>
              </SaveToCollectionDialog>

              {activeCode ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full justify-center"
                  disabled={
                    proposeToRoomMutation.isPending ||
                    Boolean(activeRoom?.candidates.some((c) => c.placeId === place.id))
                  }
                  onClick={() => proposeToRoomMutation.mutate(place.id)}
                >
                  {proposeToRoomMutation.isPending ? (
                    <Spinner aria-label="Đang đề xuất vào phòng" />
                  ) : (
                    <UsersIcon />
                  )}
                  {activeRoom?.candidates.some((c) => c.placeId === place.id)
                    ? `Đã có trong phòng ${activeCode}`
                    : `Đề xuất vào phòng ${activeCode}`}
                </Button>
              ) : null}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <ShareButton
                  title={place.name}
                  url={`/discover/${placeId}`}
                  size="default"
                  onShare={() => emitPlaceShare(placeId)}
                />
                <ReportPlaceDialog place={place}>
                  <Button variant="ghost" className="text-muted-foreground">
                    <FlagIcon />
                    Báo cáo
                  </Button>
                </ReportPlaceDialog>
              </div>

              <Button
                variant="outline"
                size="default"
                className="mt-2 w-full"
                onClick={() => setShareFriendOpen(true)}
              >
                <MessageCircleIcon className="size-4" />
                Gửi cho bạn bè
              </Button>

              <SendToFriendDialog
                open={shareFriendOpen}
                onOpenChange={setShareFriendOpen}
                attachment={{
                  type: "place",
                  id: place.id,
                  title: place.name,
                  subtitle: place.address,
                  imageUrl: place.imageUrl ?? undefined,
                }}
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-3">
            <SectionHeading>Vị trí & Chỉ đường</SectionHeading>
            <PlaceMiniMap place={place} />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {place.name} nằm ở {place.city}. Địa điểm do cộng đồng đóng góp và được kiểm duyệt
              trước khi hiển thị.
            </p>
          </SurfaceCard>
        </StickyAside>
      </SplitLayout>

      {/* Dải Địa điểm tương tự */}
      {similarPlaces.length > 0 ? (
        <section aria-labelledby="similar-places-heading" className="mt-12">
          <Carousel opts={{ align: "start" }} className="w-full">
            <div className="flex items-center justify-between gap-2">
              <SectionHeading
                id="similar-places-heading"
                icon={<MapPinIcon className="size-4 text-primary" aria-hidden="true" />}
              >
                Quán tương tự tại Đà Nẵng
              </SectionHeading>
              <div className="flex items-center gap-1.5">
                <CarouselPrevious className="static size-8 translate-y-0" />
                <CarouselNext className="static size-8 translate-y-0" />
              </div>
            </div>

            <CarouselContent className="mt-4 -ml-4">
              {similarPlaces.map((similar) => (
                <CarouselItem
                  key={similar.id}
                  className="basis-[85%] pl-4 sm:basis-1/2 lg:basis-1/3"
                >
                  <PlaceCard place={similar} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        </section>
      ) : null}

      <ReviewDeleteDialog
        placeId={placeId}
        open={deletingReview !== null}
        onClose={() => setDeletingReview(null)}
        onDeleted={() => {
          if (editingReview?.id === deletingReview?.id) {
            closeReviewForm()
          }
        }}
      />

      {heroGalleryUrls.length > 0 ? (
        <ImageLightbox
          images={heroGalleryUrls}
          index={heroLightboxIndex ?? 0}
          open={heroLightboxIndex !== null}
          onClose={() => setHeroLightboxIndex(null)}
          altPrefix={place.name}
        />
      ) : null}
    </PageContainer>
  )
}
