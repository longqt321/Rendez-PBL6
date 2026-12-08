import { AppProvider } from "./providers/app-provider"
import { AppRouter } from "./router"
import { ApiDebugOverlay } from "@/components/dev/api-debug-overlay"
import { RootErrorBoundary } from "@/components/shared/root-error-boundary"

export function App() {
  return (
    <RootErrorBoundary>
      <AppProvider>
        <AppRouter />
        {/* Overlay dev (Ctrl+Shift+D) — tự ẩn hoàn toàn ở bản PROD. */}
        <ApiDebugOverlay />
      </AppProvider>
    </RootErrorBoundary>
  )
}
