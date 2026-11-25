import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useLocalStorage, type GeolocationState } from "@uidotdev/usehooks"
import type { CityLandmark, SyncedLocation, UserLocationAnchor } from "@rendez/schema"
import { upsertSyncedLocation } from "@/features/location/api/location-api"
import {
  LOCATION_QUERY_KEYS,
  useLandmarks,
  useMyAnchors,
  useSyncedLocation,
} from "@/features/location/hooks/use-location-data"
import { calculateDistanceKm } from "@/features/places/lib/danang-districts"
import { useMe } from "@/features/profile/hooks/use-me"
import { DANANG_CENTER, type Coordinates } from "@/lib/constants"
import { GeolocationWatcher } from "./geolocation-watcher"

export type UserCoordinates = Coordinates

export type LocationSourceKind =
  | "manual_anchor"
  | "manual_landmark"
  | "device_gps"
  | "phone_synced"
  | "default_anchor"
  | "device_coarse"
  | "fallback_center"

export interface ResolvedLocationSource {
  kind: LocationSourceKind
  label: string
  coordinates: UserCoordinates
  updatedAt?: string
}

export const ACTIVE_LOCATION_SOURCE_STORAGE_KEY = "rendez.active-location-source"
const HIGH_ACCURACY_THRESHOLD_METERS = 150
const SYNC_MAX_ACCURACY_METERS = 1000
const SYNC_MIN_INTERVAL_MS = 60_000
const SYNC_MIN_DISTANCE_KM = 0.05 // 50m
let sharedLastMobileSync: { lat: number; lng: number; at: number } | null = null

const GEOLOCATION_OPTIONS: PositionOptions = {
  timeout: 8000,
  maximumAge: 60_000,
  enableHighAccuracy: true,
}

/**
 * Phát hiện thiết bị có phải điện thoại/tablet có GPS phần cứng hay không.
 * Laptop/Desktop thường chỉ ước lượng vị trí qua IP/Wi-Fi (dễ sai lệch hàng km).
 */
export function detectHardwareGpsDevice(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false
  const navWithUaData = navigator as Navigator & {
    userAgentData?: { mobile?: boolean }
  }
  if (navWithUaData.userAgentData?.mobile === true) return true
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return true
  const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches ?? false
  return coarsePointer && navigator.maxTouchPoints > 0
}

export function writeStoredSourceKey(key: string | null): void {
  try {
    if (key) window.localStorage.setItem(ACTIVE_LOCATION_SOURCE_STORAGE_KEY, JSON.stringify(key))
    else window.localStorage.removeItem(ACTIVE_LOCATION_SOURCE_STORAGE_KEY)
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: ACTIVE_LOCATION_SOURCE_STORAGE_KEY,
        newValue: key ? JSON.stringify(key) : null,
      }),
    )
  } catch {
    // Bỏ qua trong môi trường private/restricted storage
  }
}

export interface ResolveLocationInput {
  requested: boolean
  hasHardwareGps?: boolean
  selectedSourceKey: string | null
  geo: GeolocationState | null
  syncedLocation: SyncedLocation | null
  anchors: UserLocationAnchor[]
  landmarks: CityLandmark[]
}

/**
 * Thứ tự ưu tiên nguồn vị trí:
 * 1. Mốc được chọn thủ công (`anchor:<id>` hoặc `landmark:<id>`)
 * 2. Trên thiết bị có GPS phần cứng (Mobile): ưu tiên `device_gps` (accuracy <= 150m) trước `phone_synced`
 * 3. Trên Laptop/Desktop (không có GPS phần cứng): ưu tiên `phone_synced` từ điện thoại (kể cả trước khi bấm Gần tôi)
 * 4. Mốc cá nhân mặc định (`isDefault = true`)
 * 5. Vị trí ước lượng từ trình duyệt (khi đã yêu cầu `requested`)
 * 6. Tâm Đà Nẵng (`DANANG_CENTER`) khi có lỗi GPS
 */
export function resolveLocationSource(input: ResolveLocationInput): ResolvedLocationSource | null {
  const {
    selectedSourceKey,
    geo,
    syncedLocation,
    anchors,
    landmarks,
    requested,
    hasHardwareGps = true,
  } = input

  if (selectedSourceKey?.startsWith("anchor:")) {
    const id = selectedSourceKey.slice("anchor:".length)
    const found = anchors.find((a) => a.id === id)
    if (found) {
      return {
        kind: "manual_anchor",
        label: found.label,
        coordinates: { lat: found.lat, lng: found.lng },
      }
    }
  }

  if (selectedSourceKey?.startsWith("landmark:")) {
    const id = selectedSourceKey.slice("landmark:".length)
    const found = landmarks.find((l) => l.id === id)
    if (found) {
      return {
        kind: "manual_landmark",
        label: found.name,
        coordinates: { lat: found.lat, lng: found.lng },
      }
    }
  }

  const hasDeviceCoords = geo?.latitude != null && geo?.longitude != null
  const deviceAccuracy = geo?.accuracy ?? Number.POSITIVE_INFINITY

  if (
    requested &&
    hasHardwareGps &&
    hasDeviceCoords &&
    deviceAccuracy <= HIGH_ACCURACY_THRESHOLD_METERS
  ) {
    return {
      kind: "device_gps",
      label: "Vị trí hiện tại",
      coordinates: { lat: geo.latitude!, lng: geo.longitude! },
    }
  }

  // Trên laptop (không có GPS phần cứng), ưu tiên dùng ngay vị trí đồng bộ từ điện thoại
  if (syncedLocation && (!hasHardwareGps || requested)) {
    return {
      kind: "phone_synced",
      label: "Từ điện thoại",
      coordinates: { lat: syncedLocation.lat, lng: syncedLocation.lng },
      updatedAt: syncedLocation.updatedAt,
    }
  }

  const defaultAnchor = anchors.find((a) => a.isDefault)
  if (defaultAnchor && (!hasHardwareGps || requested)) {
    return {
      kind: "default_anchor",
      label: defaultAnchor.label,
      coordinates: { lat: defaultAnchor.lat, lng: defaultAnchor.lng },
    }
  }

  if (!requested) return null

  if (hasDeviceCoords) {
    return {
      kind: "device_coarse",
      label: hasHardwareGps ? "Vị trí ước lượng" : "Vị trí từ mạng (laptop)",
      coordinates: { lat: geo.latitude!, lng: geo.longitude! },
    }
  }

  if (geo?.error) {
    return {
      kind: "fallback_center",
      label: "Trung tâm Đà Nẵng",
      coordinates: DANANG_CENTER,
    }
  }

  return null
}

export async function syncLocationToServer(
  qc: ReturnType<typeof useQueryClient>,
  coords: { latitude: number; longitude: number; accuracy: number },
): Promise<SyncedLocation | null> {
  if (coords.accuracy > SYNC_MAX_ACCURACY_METERS) return null
  const now = Date.now()
  if (sharedLastMobileSync) {
    const movedKm = calculateDistanceKm(
      sharedLastMobileSync.lat,
      sharedLastMobileSync.lng,
      coords.latitude,
      coords.longitude,
    )
    if (now - sharedLastMobileSync.at < SYNC_MIN_INTERVAL_MS && movedKm < SYNC_MIN_DISTANCE_KM) {
      return null
    }
  }
  sharedLastMobileSync = { lat: coords.latitude, lng: coords.longitude, at: now }
  const loc = await upsertSyncedLocation({
    lat: coords.latitude,
    lng: coords.longitude,
    accuracy: coords.accuracy,
  })
  qc.setQueryData(LOCATION_QUERY_KEYS.syncedLocation, loc)
  return loc
}

/**
 * Chạy ở cấp AppShell: nếu người dùng đang mở app trên Mobile và đã đăng nhập,
 * tự động lấy GPS 1 lần để đồng bộ sang tài khoản cho Laptop dùng.
 */
export function useMobileGpsAutoSync() {
  const { data: me } = useMe()
  const qc = useQueryClient()
  const isAuthenticated = Boolean(me)
  const hasHardwareGps = useMemo(() => detectHardwareGpsDevice(), [])
  const syncedOnceRef = useRef(false)

  useEffect(() => {
    if (!isAuthenticated || !hasHardwareGps || syncedOnceRef.current) return
    if (!("geolocation" in navigator)) return
    syncedOnceRef.current = true

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void syncLocationToServer(qc, pos.coords).catch(() => {})
      },
      () => {},
      GEOLOCATION_OPTIONS,
    )
  }, [isAuthenticated, hasHardwareGps, qc])
}

export interface UseUserLocationResult {
  coordinates: UserCoordinates | null
  hasHardwareGps: boolean
  locationSource: ResolvedLocationSource | null
  selectedSourceKey: string | null
  selectLocationSource: (key: string | null) => void
  isLocating: boolean
  locationError: string | null
  requestLocation: () => void
  clearLocation: () => void
  locationGate: ReactNode
}

export const UserLocationContext = createContext<UseUserLocationResult | null>(null)

export function useUserLocationState(enabled: boolean): UseUserLocationResult {
  const { data: me } = useMe()
  const qc = useQueryClient()
  const isAuthenticated = enabled && Boolean(me)
  const hasHardwareGps = useMemo(() => detectHardwareGpsDevice(), [])
  const [requested, setRequested] = useState(false)
  const [geo, setGeo] = useState<GeolocationState | null>(null)
  const [selectedSourceKey, setSelectedSourceKey] = useLocalStorage<string | null>(
    ACTIVE_LOCATION_SOURCE_STORAGE_KEY,
    null,
  )

  const { data: landmarks = [] } = useLandmarks()
  const { data: anchors = [] } = useMyAnchors(isAuthenticated)
  const { data: syncedLocation = null } = useSyncedLocation(isAuthenticated)

  const pushMobileGps = useCallback(
    (lat: number, lng: number, accuracy: number) => {
      void syncLocationToServer(qc, { latitude: lat, longitude: lng, accuracy }).catch(() => {})
    },
    [qc],
  )

  // Chỉ thiết bị có GPS phần cứng (Mobile) mới được phép đẩy vị trí lên /me/location.
  useEffect(() => {
    if (!enabled || !isAuthenticated || !hasHardwareGps) return
    if (geo?.latitude == null || geo?.longitude == null || geo.accuracy == null) return
    pushMobileGps(geo.latitude, geo.longitude, geo.accuracy)
  }, [enabled, isAuthenticated, hasHardwareGps, geo, pushMobileGps])

  const handleState = useCallback((state: GeolocationState) => setGeo(state), [])

  const resolvedSource = useMemo(
    () =>
      resolveLocationSource({
        requested,
        hasHardwareGps,
        selectedSourceKey,
        geo,
        syncedLocation,
        anchors,
        landmarks,
      }),
    [requested, hasHardwareGps, selectedSourceKey, geo, syncedLocation, anchors, landmarks],
  )

  const coordinates = resolvedSource?.coordinates ?? null

  const locationError = useMemo(() => {
    if (resolvedSource && resolvedSource.kind !== "fallback_center") return null
    if (!requested || !geo?.error) return null
    switch (geo.error.code) {
      case geo.error.PERMISSION_DENIED:
        return "Bạn đã từ chối quyền vị trí. Đang dùng vị trí trung tâm Đà Nẵng."
      case geo.error.POSITION_UNAVAILABLE:
        return "Không xác định được vị trí. Đang dùng vị trí trung tâm Đà Nẵng."
      case geo.error.TIMEOUT:
        return "Lấy vị trí quá lâu. Đang dùng vị trí trung tâm Đà Nẵng."
      default:
        return "Không lấy được toạ độ GPS. Đang dùng vị trí trung tâm Đà Nẵng."
    }
  }, [requested, geo, resolvedSource])

  const requestLocation = useCallback(() => setRequested(true), [])
  const clearLocation = useCallback(() => {
    setRequested(false)
    setGeo(null)
    setSelectedSourceKey(null)
  }, [setSelectedSourceKey])

  const selectLocationSource = useCallback(
    (key: string | null) => {
      setSelectedSourceKey(key)
      if (key === null) {
        setRequested(true)
        void qc.invalidateQueries({ queryKey: LOCATION_QUERY_KEYS.syncedLocation })
      }
    },
    [qc, setSelectedSourceKey],
  )

  return {
    coordinates,
    hasHardwareGps,
    locationSource: resolvedSource,
    selectedSourceKey,
    selectLocationSource,
    isLocating:
      requested && !selectedSourceKey && resolvedSource === null && (geo === null || geo.loading),
    locationError,
    requestLocation,
    clearLocation,
    locationGate:
      enabled && requested ? (
        <GeolocationWatcher options={GEOLOCATION_OPTIONS} onState={handleState} />
      ) : null,
  }
}

export function useUserLocation(): UseUserLocationResult {
  const shared = useContext(UserLocationContext)
  const fallback = useUserLocationState(shared === null)
  return shared ?? fallback
}
