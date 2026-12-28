import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  createCollection,
  deleteCollection,
  likeCollection,
  reorderCollectionPlaces,
  setCollectionPlace,
  unlikeCollection,
  updateCollection,
} from "../api/collections"
import type { CreateCollectionInput, UpdateCollectionInput } from "../api/collections"
import type { Collection, CollectionSummary } from "../types/collection"
import { savedPlacesQueryKey } from "@/features/saved/hooks/use-saved-places"

export function collectionsQueryKey(placeId?: string) {
  return placeId ? (["collections", { placeId }] as const) : (["collections"] as const)
}

export function userCollectionsQueryKey(handle: string) {
  return ["users", handle, "collections"] as const
}

function invalidateAllUserCollections(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({
    queryKey: ["users"],
    predicate: (query) => query.queryKey[2] === "collections",
  })
}

export function useCreateCollection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateCollectionInput) => createCollection(input),
    onSuccess: (collection) => {
      void queryClient.invalidateQueries({ queryKey: collectionsQueryKey() })
      void queryClient.invalidateQueries({
        queryKey: userCollectionsQueryKey(collection.owner.handle),
      })
    },
  })
}

export function useUpdateCollection(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateCollectionInput) => updateCollection(id, input),
    onSuccess: (collection) => {
      queryClient.setQueryData<Collection>(["collections", collection.id], collection)
      void queryClient.invalidateQueries({ queryKey: collectionsQueryKey() })
      void queryClient.invalidateQueries({
        queryKey: userCollectionsQueryKey(collection.owner.handle),
      })
    },
  })
}

export function useDeleteCollection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteCollection(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<CollectionSummary[]>(collectionsQueryKey(), (items) =>
        items?.filter((item) => item.id !== id),
      )
      void queryClient.invalidateQueries({ queryKey: collectionsQueryKey() })
      invalidateAllUserCollections(queryClient)
    },
  })
}

export function useSetCollectionPlace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, placeId, member }: { id: string; placeId: string; member: boolean }) =>
      setCollectionPlace(id, placeId, member),
    onSuccess: (collection) => {
      queryClient.setQueryData<Collection>(["collections", collection.id], collection)
      void queryClient.invalidateQueries({ queryKey: collectionsQueryKey() })

      void queryClient.invalidateQueries({ queryKey: savedPlacesQueryKey })
      void queryClient.invalidateQueries({
        queryKey: userCollectionsQueryKey(collection.owner.handle),
      })
    },
  })
}

export function useSetCollectionLike(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ liked }: { liked: boolean }) =>
      liked ? likeCollection(id) : unlikeCollection(id),
    onMutate: async ({ liked }) => {
      await queryClient.cancelQueries({ queryKey: ["collections", id] })
      const previousDetail = queryClient.getQueryData<Collection>(["collections", id])
      const previousList = queryClient.getQueryData<CollectionSummary[]>(collectionsQueryKey())

      const applyLike = <T extends { likeCount: number; likedByMe: boolean }>(item: T): T => ({
        ...item,
        likedByMe: liked,
        likeCount: item.likeCount + (liked ? 1 : -1),
      })

      if (previousDetail) {
        queryClient.setQueryData<Collection>(["collections", id], applyLike(previousDetail))
      }
      queryClient.setQueryData<CollectionSummary[]>(collectionsQueryKey(), (items) =>
        items?.map((item) => (item.id === id ? applyLike(item) : item)),
      )

      return { previousDetail, previousList }
    },
    onError: (_error, _vars, context) => {
      if (context?.previousDetail) {
        queryClient.setQueryData(["collections", id], context.previousDetail)
      }
      if (context?.previousList) {
        queryClient.setQueryData(collectionsQueryKey(), context.previousList)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["collections", id] })
      invalidateAllUserCollections(queryClient)
    },
  })
}

export function useReorderCollectionPlaces(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (placeIds: string[]) => reorderCollectionPlaces(id, placeIds),
    onMutate: async (placeIds) => {
      await queryClient.cancelQueries({ queryKey: ["collections", id] })
      const previous = queryClient.getQueryData<Collection>(["collections", id])
      if (previous) {
        queryClient.setQueryData<Collection>(["collections", id], {
          ...previous,
          placeIds,
        })
      }
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["collections", id], context.previous)
      }
    },
    onSuccess: (collection) => {
      queryClient.setQueryData<Collection>(["collections", collection.id], collection)
      void queryClient.invalidateQueries({ queryKey: collectionsQueryKey() })
      void queryClient.invalidateQueries({
        queryKey: userCollectionsQueryKey(collection.owner.handle),
      })
    },
  })
}
