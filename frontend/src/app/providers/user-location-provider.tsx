import { useMemo, type ReactNode } from "react"
import {
  UserLocationContext,
  useUserLocationState,
  type UseUserLocationResult,
} from "@/hooks/use-user-location"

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
