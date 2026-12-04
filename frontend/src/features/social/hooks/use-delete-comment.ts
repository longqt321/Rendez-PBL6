import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import type { Page } from "@/types/api"
import { deleteComment } from "../api/delete-comment"
import type { Comment } from "../types/comment"
import { patchPostInCache } from "./patch-post-in-cache"

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (commentId: string) => deleteComment(commentId),
    onSuccess: (_data, commentId) => {
      queryClient.setQueriesData<InfiniteData<Page<Comment>>>(
        { queryKey: ["comments", postId] },
        (old) => {
          if (!old) return old
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.filter((item) => item.id !== commentId),
            })),
          }
        },
      )
      patchPostInCache(queryClient, postId, (post) => ({
        ...post,
        commentCount: Math.max(0, post.commentCount - 1),
      }))
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["comments", postId] })
    },
  })
}
