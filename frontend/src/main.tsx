import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "@/app/app"
import { installPreloadErrorHandler, installServiceWorkerUpdateReload } from "@/lib/chunk-errors"
import { initClientTelemetry } from "@/lib/telemetry"
import "./index.css"

initClientTelemetry()
installPreloadErrorHandler()
installServiceWorkerUpdateReload()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
