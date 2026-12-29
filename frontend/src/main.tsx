import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "@/app/app"
import { installPreloadErrorHandler } from "@/lib/chunk-errors"
import { initClientTelemetry } from "@/lib/telemetry"
import "./index.css"

initClientTelemetry()
installPreloadErrorHandler()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
