import { Suspense, lazy, useState } from "react"
import { Link, useNavigate, useParams } from "react-router"
import {
  ArrowLeftIcon,
  LayoutGridIcon,
  LockIcon,
  LogInIcon,
  MapIcon,
  MessageCircleIcon,
  PencilIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"
import { PageContainer, SurfaceCard } from "@/components/layout/page-primitives"
import { ErrorState } from "@/components/shared/error-state"
import { ShareButton } from "@/components/shared/share-button"
import { SendToFriendDialog } from "@/features/messages/components/send-to-friend-dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMe } from "@/features/profile/hooks/use-me"
import { isNotFoundError, isUnauthorizedError } from "@/lib/axios"
import { CollectionLikeButton } from "../components/collection-like-button"
import { CollectionPlaceItem } from "../components/collection-place-item"
import { EditCollectionDialog } from "../components/edit-collection-dialog"
import { SortableCollectionPlaces } from "../components/sortable-collection-places"
import { useCollection } from "../hooks/use-collection"
import { useDeleteCollection } from "../hooks/use-collections"
import type { Place } from "@/features/places/types/place"
import type { Collection } from "../types/collection"

const PlacesMap = lazy(() =>
  import("@/features/places/components/places-map").then((m) => ({ default: m.PlacesMap })),
)

function CollectionNotFound() {
  return (
    <PageContainer size="wide">
      <h1 className="sr-only">Không tìm thấy bộ sưu tập</h1>
      <Empty className="mt-8">
        <EmptyHeader>
          <EmptyTitle>Không tìm thấy bộ sưu tập</EmptyTitle>
          <EmptyDescription>Bộ sưu tập có thể đã bị xoá hoặc link không đúng.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </PageContainer>
  )
}

interface CollectionHeaderCardProps {
  readonly collection: Collection
  readonly onDeleteClick: () => void
}

function CollectionHeaderCard({ collection, onDeleteClick }: CollectionHeaderCardProps) {
  const [shareFriendOpen, setShareFriendOpen] = useState(false)
  return (
    <SurfaceCard variant="accent" padding="lg" className="mt-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {collection.name}
            </h1>
            {collection.isPrivate ? (
              <Badge variant="secondary" className="gap-1 text-xs">
                <LockIcon className="size-3" aria-hidden="true" />
                Riêng tư
              </Badge>
            ) : null}
          </div>
          {collection.description ? (
            <p className="max-w-2xl text-sm leading-relaxed break-words whitespace-pre-line text-muted-foreground">
              {collection.description}
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">{collection.placeIds.length}</span> địa
            điểm ·{" "}
            {collection.isMine ? (
              collection.owner.name
            ) : (
              <Link
                to={`/u/${collection.owner.handle}`}
                className="underline underline-offset-2 hover:text-foreground"
              >
                {collection.owner.name}
              </Link>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {collection.placeIds.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              render={
                <Link
                  to={`/rooms/new?places=${encodeURIComponent(collection.placeIds.join(","))}`}
                />
              }
            >
              <UsersIcon className="size-4" />
              Lập phòng nhóm từ bộ sưu tập
            </Button>
          ) : null}
          <CollectionLikeButton collection={collection} />
          <ShareButton
            title={`Bộ sưu tập “${collection.name}”`}
            url={`/collections/${collection.id}`}
          />
          <Button variant="outline" size="sm" onClick={() => setShareFriendOpen(true)}>
            <MessageCircleIcon className="size-4" />
            Gửi cho bạn bè
          </Button>
          <SendToFriendDialog
            open={shareFriendOpen}
            onOpenChange={setShareFriendOpen}
            attachment={{
              type: "collection",
              id: collection.id,
              title: collection.name,
              subtitle: collection.description || `${collection.placeIds.length} địa điểm`,
            }}
          />
          {collection.isMine ? (
            <>
              <EditCollectionDialog collection={collection}>
                <Button variant="outline" size="sm">
                  <PencilIcon />
                  Sửa
                </Button>
              </EditCollectionDialog>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={onDeleteClick}
              >
                <Trash2Icon />
                Xoá
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </SurfaceCard>
  )
}

function CollectionPlacesList({ collection }: Readonly<{ collection: Collection }>) {
  const [viewMode, setViewMode] = useState<"list" | "map">("list")

  if (collection.placeIds.length === 0) {
    return (
      <Empty className="mt-8 border border-dashed border-border">
        <EmptyHeader>
          <EmptyTitle>Bộ sưu tập đang trống</EmptyTitle>
          <EmptyDescription>
            Mở một{" "}
            <Link to="/discover" className="underline underline-offset-2">
              địa điểm
            </Link>{" "}
            và nhấn “Lưu vào bộ sưu tập”.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  const orderedPlaces = (collection.places ?? []).filter((p): p is Place => Boolean(p))
  const mappablePlaces = orderedPlaces.filter(
    (p) => typeof p.lat === "number" && typeof p.lng === "number",
  )
  const placesById = new Map(orderedPlaces.map((p) => [p.id, p]))

  return (
    <div className="mt-5 space-y-4">
      {mappablePlaces.length > 0 ? (
        <div className="flex items-center justify-between gap-2">
          <Tabs
            value={viewMode}
            onValueChange={(next) => setViewMode(next === "map" ? "map" : "list")}
          >
            <TabsList>
              <TabsTrigger value="list" className="gap-1.5">
                <LayoutGridIcon className="size-3.5" aria-hidden="true" />
                Danh sách
              </TabsTrigger>
              <TabsTrigger value="map" className="gap-1.5">
                <MapIcon className="size-3.5" aria-hidden="true" />
                Bản đồ Food Tour ({mappablePlaces.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      ) : null}

      {viewMode === "map" && mappablePlaces.length > 0 ? (
        <Suspense
          fallback={
            <div className="flex h-[520px] items-center justify-center rounded-surface border border-border bg-muted/30">
              <Spinner aria-label="Đang tải bản đồ Food Tour" />
            </div>
          }
        >
          <PlacesMap places={mappablePlaces} height="520px" />
        </Suspense>
      ) : (
        <SortableCollectionPlaces
          collectionId={collection.id}
          placeIds={collection.placeIds}
          canReorder={collection.isMine}
          renderItem={(placeId) => (
            <CollectionPlaceItem
              placeId={placeId}
              initialPlace={placesById.get(placeId)}
              canRemove={collection.isMine}
              collectionId={collection.id}
            />
          )}
        />
      )}
    </div>
  )
}

export function CollectionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: collection, isPending, isError, error, refetch } = useCollection(id ?? "")
  const deleteCollection = useDeleteCollection()
  const [confirming, setConfirming] = useState(false)
  const { data: me, error: meError } = useMe()
  const isGuest = !me && isUnauthorizedError(meError)

  if (!id) return <CollectionNotFound />

  if (isPending) {
    return (
      <PageContainer size="wide">
        <h1 className="sr-only">Chi tiết bộ sưu tập</h1>
        <p className="py-16 text-center text-sm text-muted-foreground">
          <Spinner aria-label="Đang tải bộ sưu tập" /> Đang tải bộ sưu tập…
        </p>
      </PageContainer>
    )
  }

  if (isError || !collection) {
    const notFound = isNotFoundError(error) || (!isError && !collection)
    return (
      <PageContainer size="wide">
        <h1 className="sr-only">{notFound ? "Không tìm thấy bộ sưu tập" : "Lỗi tải bộ sưu tập"}</h1>
        <ErrorState
          className="mt-8"
          title={notFound ? "Không tìm thấy bộ sưu tập" : "Không tải được bộ sưu tập"}
          description={notFound ? "Bộ sưu tập có thể đã bị xoá hoặc link không đúng." : undefined}
          onRetry={
            notFound
              ? undefined
              : () => {
                  refetch().catch(() => {})
                }
          }
        />
      </PageContainer>
    )
  }

  const collectionId = collection.id

  function handleDelete() {
    deleteCollection.mutate(collectionId, {
      onSuccess: () => {
        toast.success(`Đã xoá bộ sưu tập “${collection?.name}”`)
        void navigate("/saved")
      },
      onError: () => toast.error("Không xoá được, thử lại nhé"),
    })
  }

  const targetPath = `/collections/${collection.id}`
  const loginNextUrl = `/login?next=${encodeURIComponent(targetPath)}`

  return (
    <PageContainer size="wide">
      {isGuest ? null : (
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to="/saved" />}>Đã lưu</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{collection.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      )}

      <CollectionHeaderCard collection={collection} onDeleteClick={() => setConfirming(true)} />

      <CollectionPlacesList collection={collection} />

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá bộ sưu tập?</AlertDialogTitle>
            <AlertDialogDescription>
              “{collection.name}” và danh sách địa điểm trong đó sẽ bị xoá vĩnh viễn. Các địa điểm
              vẫn còn nguyên ở Khám phá.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ lại</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteCollection.isPending}
            >
              {deleteCollection.isPending ? (
                <Spinner aria-label="Đang xoá bộ sưu tập" />
              ) : (
                <Trash2Icon />
              )}
              Xoá bộ sưu tập
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {isGuest ? (
        <Button variant="outline" size="sm" className="mt-6" render={<Link to={loginNextUrl} />}>
          <LogInIcon />
          Đăng nhập để lưu bộ sưu tập
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="mt-6"
          onClick={() => {
            void navigate("/saved")
          }}
        >
          <ArrowLeftIcon />
          Về trang Đã lưu
        </Button>
      )}
    </PageContainer>
  )
}
