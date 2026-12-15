import { api } from "@/lib/axios"
import { idempotencyHeaders } from "@/lib/idempotency"
import type { Page } from "@/types/api"
import type { Collection, CollectionSummary } from "../types/collection"

export async function getCollections(params?: { placeId?: string }): Promise<CollectionSummary[]> {
  const { data } = await api.get<Page<CollectionSummary>>("/collections", { params })
  return data.items
}

export async function getUserCollections(handle: string): Promise<CollectionSummary[]> {
  const { data } = await api.get<Page<CollectionSummary>>(`/users/${handle}/collections`)
  return data.items
}

export interface CreateCollectionInput {
  name: string
  description?: string
  isPrivate?: boolean
}

export async function createCollection(input: CreateCollectionInput): Promise<Collection> {
  const { data } = await api.post<Collection>("/collections", input, {
    headers: idempotencyHeaders(),
  })
  return data
}

export interface UpdateCollectionInput {
  name?: string
  description?: string
  isPrivate?: boolean
}

export async function updateCollection(
  id: string,
  input: UpdateCollectionInput,
): Promise<Collection> {
  const { data } = await api.patch<Collection>(`/collections/${id}`, input)
  return data
}

export async function getCollection(id: string): Promise<Collection> {
  const { data } = await api.get<Collection>(`/collections/${id}`)
  return data
}

export async function deleteCollection(id: string): Promise<void> {
  await api.delete(`/collections/${id}`)
}

export async function setCollectionPlace(
  id: string,
  placeId: string,
  member: boolean,
): Promise<Collection> {
  const { data } = await api.patch<Collection>(`/collections/${id}/places`, {
    placeId,
    member,
  })
  return data
}

export async function likeCollection(id: string): Promise<Collection> {
  const { data } = await api.post<Collection>(`/collections/${id}/like`)
  return data
}

export async function unlikeCollection(id: string): Promise<Collection> {
  const { data } = await api.delete<Collection>(`/collections/${id}/like`)
  return data
}

export async function reorderCollectionPlaces(id: string, placeIds: string[]): Promise<Collection> {
  const { data } = await api.patch<Collection>(`/collections/${id}/reorder`, { placeIds })
  return data
}

export async function getLikedCollections(): Promise<CollectionSummary[]> {
  const { data } = await api.get<{ items: CollectionSummary[] }>("/collections/liked")
  return data.items
}

export async function updateCollectionPlaceNote(
  id: string,
  placeId: string,
  note: string | null,
): Promise<{ ok: boolean; note: string | null }> {
  const { data } = await api.patch<{ ok: boolean; note: string | null }>(
    `/collections/${id}/places/${placeId}`,
    { note },
  )
  return data
}
