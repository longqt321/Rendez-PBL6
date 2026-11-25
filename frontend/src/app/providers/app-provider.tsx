import type { ReactNode } from "react"
import { MotionConfig } from "motion/react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { RoomsProvider } from "@/features/rooms/hooks/rooms-provider"
import { QueryProvider } from "./query-provider"
import { SkinProvider } from "./skin-provider"
import { ThemeProvider } from "./theme-provider"
import { UserLocationProvider } from "./user-location-provider"

export function AppProvider({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <SkinProvider>
          <QueryProvider>
            <TooltipProvider>
              <UserLocationProvider>
                <RoomsProvider>
                  {children}
                  <Toaster />
                </RoomsProvider>
              </UserLocationProvider>
            </TooltipProvider>
          </QueryProvider>
        </SkinProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
