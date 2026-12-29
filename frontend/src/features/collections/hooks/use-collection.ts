import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { toast } from "sonner"
import {
  getCollection,
  getCollections,
  getUserCollections,
  updateCollectionPlaceNote,
} from "../api/collections"
import { collectionsQueryKey, userCollectionsQueryKey } from "./use-collections"

export function collectionsQueryOptions(params?: { placeId?: string; enabled?: boolean }) {
  return queryOptions({
    queryKey: collectionsQueryKey(params?.placeId),
    queryFn: () => getCollections(params?.placeId ? { placeId: params.placeId } : undefined),
    placeholderData: keepPreviousData,
    enabled: params?.enabled ?? true,
  })
}

export function userCollectionsQueryOptions(handle: string) {
  return queryOptions({
    queryKey: userCollectionsQueryKey(handle),
    queryFn: () => getUserCollections(handle),
    placeholderData: keepPreviousData,
    enabled: handle.length > 0,
  })
}

export function collectionQueryOptions(id: string) {
  return queryOptions({
    queryKey: ["collections", id] as const,
    queryFn: () => getCollection(id),
    enabled: id.length > 0,
    placeholderData: keepPreviousData,
  })
}

export function useCollections(params?: { placeId?: string; enabled?: boolean }) {
  return useQuery(collectionsQueryOptions(params))
}

export function useUserCollections(handle: string) {
  return useQuery(userCollectionsQueryOptions(handle))
}

export function useCollection(id: string) {
  return useQuery(collectionQueryOptions(id))
}

export function useUpdateCollectionPlaceNote(collectionId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ placeId, note }: { placeId: string; note: string | null }) =>
      updateCollectionPlaceNote(collectionId, placeId, note),
    onSuccess: () => {
      toast.success("Đã lưu ghi chú địa điểm")
      void queryClient.invalidateQueries({ queryKey: ["collections", collectionId] })
    },
    onError: () => {
      toast.error("Không thể lưu ghi chú")
    },
  })
}
