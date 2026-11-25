import { useMemo, type ReactNode } from "react"
import {
  UserLocationContext,
  useUserLocationState,
  type UseUserLocationResult,
} from "@/hooks/use-user-location"

/**
 * Chia sẻ 1 nguồn trạng thái vị trí & GPS duy nhất cho toàn bộ ứng dụng,
 * tránh reset trạng thái `requested`/`geo` khi chuyển trang `/discover` ↔ `/map` ↔ `/rooms/:code`.
 */
export function UserLocationProvider({ children }: Readonly<{ children: ReactNode }>) {
  const state = useUserLocationState(true)
  const sharedValue = useMemo<UseUserLocationResult>(
    () => ({ ...state, locationGate: null }),
    [state],
  )

  return (
    <UserLocationContext.Provider value={sharedValue}>
      {state.locationGate}
      {children}
    </UserLocationContext.Provider>
  )
}
