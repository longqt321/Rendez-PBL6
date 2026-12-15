import { AppProvider } from "./providers/app-provider"
import { AppRouter } from "./router"
import { ApiDebugOverlay } from "@/components/dev/api-debug-overlay"
import { RootErrorBoundary } from "@/components/shared/root-error-boundary"

export function App() {
  return (
    <RootErrorBoundary>
      <AppProvider>
        <AppRouter />
        <ApiDebugOverlay />
      </AppProvider>
    </RootErrorBoundary>
  )
}
