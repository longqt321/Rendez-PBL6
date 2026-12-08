import { PencilIcon, ThumbsUpIcon, Trash2Icon } from "lucide-react"
import { Link } from "react-router"
import { cn } from "@/lib/utils"
import { SafeImage } from "@/components/shared/safe-image"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Item } from "@/components/ui/item"
import { formatRelativeTime } from "@/lib/format"
import type { Review } from "../types/review"
import { ReviewTierBadge } from "./review-tier-badge"
import { useVoteReviewHelpful } from "../hooks/use-vote-review-helpful"

interface ReviewItemProps {
  review: Review
  onEdit?: (review: Review) => void
  onDelete?: (review: Review) => void
}

export function ReviewItem({ review, onEdit, onDelete }: ReviewItemProps) {
  const voteMutation = useVoteReviewHelpful(review.placeId, review.id)
  const helpfulCount = review.helpfulCount ?? 0
  const helpfulByMe = review.helpfulByMe ?? false

  return (
    <Item
      variant="outline"
      render={<article />}
      role="listitem"
      className="flex-col items-stretch gap-2.5 rounded-surface bg-card p-4 shadow-(--shadow-soft)"
    >
      <header className="flex items-center gap-2.5">
        <Link to={`/u/${review.author.handle}`} className="shrink-0">
          <Avatar size="lg">
            <AvatarFallback className="bg-accent font-bold text-accent-foreground">
              {review.author.initials}
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <Link
            to={`/u/${review.author.handle}`}
            className="truncate text-sm font-semibold hover:underline"
          >
            {review.author.name}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>@{review.author.handle}</span>
            {review.authorReviewCount !== undefined ? (
              <span>· {review.authorReviewCount} đánh giá</span>
            ) : null}
            {review.isFollowingAuthor ? (
              <Badge variant="secondary" className="px-1.5 py-0 text-xs font-medium">
                Đang theo dõi
              </Badge>
            ) : null}
          </div>
        </div>
        {review.isMine ? (
          <div className="flex items-center gap-1">
            {onEdit ? (
              <Button variant="ghost" size="sm" onClick={() => onEdit(review)}>
                <PencilIcon />
                Sửa
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => onDelete(review)}
                aria-label="Xoá đánh giá"
              >
                <Trash2Icon />
                Xoá
              </Button>
            ) : null}
          </div>
        ) : null}
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <ReviewTierBadge tier={review.tier} />
        <Badge variant="secondary" className="text-xs font-normal">
          {formatRelativeTime(review.createdAt)}
        </Badge>
      </div>
      {review.recommendedDishes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Món nên gọi:</span>
          {review.recommendedDishes.map((dish) => (
            <Badge key={dish} variant="outline" className="text-xs font-normal">
              {dish}
            </Badge>
          ))}
        </div>
      ) : null}
      {review.content ? (
        <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
          {review.content}
        </p>
      ) : null}
      {review.images && review.images.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {review.images.map((url) => (
            <SafeImage
              key={url}
              src={url}
              alt="Ảnh đính kèm đánh giá"
              className="size-20 rounded-control border border-border"
            />
          ))}
        </div>
      ) : null}
      <div className="flex items-center justify-between border-t border-border/40 pt-2 text-xs">
        <Button
          type="button"
          variant={helpfulByMe ? "secondary" : "ghost"}
          size="sm"
          className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => voteMutation.mutate()}
          disabled={voteMutation.isPending}
        >
          <ThumbsUpIcon className={cn("size-3.5", helpfulByMe && "fill-current text-primary")} />
          <span>Hữu ích ({helpfulCount})</span>
        </Button>
      </div>
    </Item>
  )
}
