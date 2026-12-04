import { useState } from "react"
import {
  MapPinIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useUpdatePost } from "../hooks/use-update-post"
import type { Post } from "../types/post"
import { AttachPostPlaceDialog } from "./attach-post-place-dialog"
import { EditPostDialog } from "./edit-post-dialog"
import { PostDeleteDialog } from "./post-delete-dialog"

interface PostOwnerMenuProps {
  readonly post: Post
}

/** Menu thao tác bài viết dùng chung giữa feed (`PostCard`) và trang chi tiết (`PostPreview`). */
export function PostOwnerMenu({ post }: PostOwnerMenuProps) {
  const updatePost = useUpdatePost()
  const [editOpen, setEditOpen] = useState(false)
  const [attachPlaceOpen, setAttachPlaceOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-xs" aria-label="Tuỳ chọn bài đăng">
              <MoreHorizontalIcon />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <PencilIcon />
            Chỉnh sửa bài
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={updatePost.isPending}
            onClick={() => {
              const nextPinned = !post.pinnedAt
              updatePost.mutate(
                { postId: post.id, input: { pinned: nextPinned } },
                {
                  onSuccess: () =>
                    toast.success(nextPinned ? "Đã ghim lên hồ sơ" : "Đã bỏ ghim bài viết"),
                  onError: () => toast.error("Không cập nhật được trạng thái ghim"),
                },
              )
            }}
          >
            {post.pinnedAt ? <PinOffIcon /> : <PinIcon />}
            {post.pinnedAt ? "Bỏ ghim khỏi hồ sơ" : "Ghim lên hồ sơ"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setAttachPlaceOpen(true)}>
            <MapPinIcon />
            {post.place ? "Đổi địa điểm" : "Gắn địa điểm"}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            Xoá bài
            <Trash2Icon />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditPostDialog post={post} open={editOpen} onOpenChange={setEditOpen} />
      <AttachPostPlaceDialog
        postId={post.id}
        currentPlaceId={post.place?.id ?? null}
        open={attachPlaceOpen}
        onOpenChange={setAttachPlaceOpen}
      />
      <PostDeleteDialog postId={post.id} open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </>
  )
}
