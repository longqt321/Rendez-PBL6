import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { useUserLocation } from "@/hooks/use-user-location"
import type { Room } from "../types/room"
import type { UseRoomsResult } from "./use-rooms"

export function useRoomLocation(
  room: Room | undefined,
  updateMyLocation: UseRoomsResult["updateMyLocation"],
) {
  const { coordinates, locationSource, isLocating, requestLocation, locationGate } =
    useUserLocation()
  const pendingDeviceLocationRef = useRef(false)

  useEffect(() => {
    if (!pendingDeviceLocationRef.current || !coordinates || !room) return
    pendingDeviceLocationRef.current = false
    void updateMyLocation(room.code, {
      lat: coordinates.lat,
      lng: coordinates.lng,
      locationLabel: locationSource?.label ?? "Vị trí hiện tại",
    })
      .then(() => toast.success("Đã cập nhật vị trí của bạn trên bản đồ nhóm"))
      .catch(() => toast.error("Không cập nhật được vị trí"))
  }, [coordinates, locationSource, room, updateMyLocation])

  async function handleSetPresetLocation(input: { lat: number; lng: number; label: string }) {
    if (!room) return
    try {
      await updateMyLocation(room.code, {
        lat: input.lat,
        lng: input.lng,
        locationLabel: input.label,
      })
      toast.success(`Đã đặt vị trí của bạn: ${input.label}`)
    } catch {
      toast.error("Không cập nhật được vị trí")
    }
  }

  async function handlePickMyLocation(coords: { lat: number; lng: number }) {
    await handleSetPresetLocation({
      lat: coords.lat,
      lng: coords.lng,
      label: "Vị trí đã ghim trên bản đồ",
    })
  }

  function handleUseDeviceLocation() {
    if (!room) return
    if (coordinates) {
      void handleSetPresetLocation({
        lat: coordinates.lat,
        lng: coordinates.lng,
        label: locationSource?.label ?? "Vị trí hiện tại",
      })
      return
    }
    pendingDeviceLocationRef.current = true
    requestLocation()
  }

  return {
    isLocating,
    locationGate,
    handleSetPresetLocation,
    handlePickMyLocation,
    handleUseDeviceLocation,
  }
}
