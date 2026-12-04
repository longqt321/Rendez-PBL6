import { useState } from "react"
import { Link } from "react-router"
import { ArrowUpRightIcon, MapPinIcon } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ImageLightbox } from "@/components/shared/image-lightbox"
import { SafeImage } from "@/components/shared/safe-image"
import { useMe } from "@/features/profile/hooks/use-me"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Post } from "../types/post"
import { PostOwnerMenu } from "./post-owner-menu"

interface PostPreviewProps {
  post: Post
  footer?: React.ReactNode
}

export function PostPreview({ post, footer }: PostPreviewProps) {
  const { data: me } = useMe()
  const isMine = Boolean(me && me.id === post.author.id)
  const place = post.place
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <Link to={`/u/${post.author.handle}`} className="shrink-0">
            <Avatar>
              <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
                {post.author.initials}
              </AvatarFallback>
            </Avatar>
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm leading-tight font-semibold">
              <Link to={`/u/${post.author.handle}`} className="hover:underline">
                {post.author.name}
              </Link>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              @{post.author.handle} · {formatRelativeTime(post.createdAt)}
            </p>
          </div>
          {isMine ? <PostOwnerMenu post={post} /> : null}
        </div>

        <p className="text-base leading-relaxed break-words whitespace-pre-line">{post.caption}</p>

        {post.images.length > 0 ? (
          <div
            className={cn("grid gap-1.5", post.images.length === 1 ? "grid-cols-1" : "grid-cols-2")}
          >
            {post.images.map((url, index) => (
              <Button
                key={`${post.id}-${index}`}
                type="button"
                variant="ghost"
                onClick={() => setLightboxIndex(index)}
                aria-label={`Phóng to ảnh ${index + 1}`}
                className="group relative h-auto overflow-hidden rounded-control bg-muted p-0 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <SafeImage
                  src={url}
                  alt={`Ảnh ${index + 1}/${post.images.length} của bài đăng`}
                  className="aspect-square h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </Button>
            ))}
          </div>
        ) : null}

        {place ? (
          <Link
            to={`/discover/${place.id}`}
            data-slot="post-place"
            className="group flex items-center gap-2.5 rounded-surface border border-border/80 bg-muted/50 px-3 py-2 transition-colors hover:border-primary/45 hover:bg-primary/5"
          >
            <MapPinIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold group-hover:text-primary">
                {place.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">{place.address}</span>
            </span>
            <ArrowUpRightIcon
              className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
              aria-hidden="true"
            />
          </Link>
        ) : null}

        {footer}
      </div>

      <ImageLightbox
        images={post.images}
        index={lightboxIndex ?? 0}
        open={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
        altPrefix={`Bài đăng của ${post.author.name}`}
      />
    </div>
  )
}
