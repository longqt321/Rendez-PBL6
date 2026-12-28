import { FolderIcon } from "lucide-react"
import { ErrorState } from "@/components/shared/error-state"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { CollectionCard } from "@/features/collections/components/collection-card"
import { useUserCollections } from "@/features/collections/hooks/use-collection"

interface ProfileCollectionGridProps {
  handle: string

  isMe: boolean
}

export function ProfileCollectionGrid({ handle, isMe }: ProfileCollectionGridProps) {
  const { data: collections, isPending, isError, refetch } = useUserCollections(handle)

  if (isPending) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        <Spinner aria-label="Đang tải bộ sưu tập" /> Đang tải bộ sưu tập…
      </p>
    )
  }

  if (isError) {
    return (
      <ErrorState
        variant="plain"
        className="mt-2"
        title="Không tải được bộ sưu tập"
        onRetry={() => {
          refetch().catch(() => {})
        }}
      />
    )
  }

  if (!collections || collections.length === 0) {
    return (
      <Empty className="mt-2">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FolderIcon />
          </EmptyMedia>
          <EmptyTitle>Chưa có bộ sưu tập công khai</EmptyTitle>
          <EmptyDescription>
            {isMe
              ? "Tạo bộ sưu tập từ trang địa điểm để gom những quán bạn thích."
              : "Người này chưa chia sẻ bộ sưu tập nào."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <ul className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
      {collections.map((collection) => (
        <li key={collection.id}>
          <CollectionCard collection={collection} />
        </li>
      ))}
    </ul>
  )
}
