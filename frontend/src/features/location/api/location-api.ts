import type { CityLandmark, SyncedLocation, UpsertSyncedLocationInput } from "@rendez/schema"
import { api } from "@/lib/axios"

export async function getLandmarks(): Promise<CityLandmark[]> {
  const { data } = await api.get<{ items: CityLandmark[] }>("/landmarks")
  return data.items
}

export async function getSyncedLocation(): Promise<SyncedLocation | null> {
  const { data } = await api.get<{ location: SyncedLocation | null }>("/me/location")
  return data.location
}

export async function upsertSyncedLocation(
  input: UpsertSyncedLocationInput,
): Promise<SyncedLocation> {
  const { data } = await api.put<{ location: SyncedLocation }>("/me/location", input)
  return data.location
}

export async function deleteSyncedLocation(): Promise<void> {
  await api.delete("/me/location")
}
