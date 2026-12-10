type ClientErrorSource = "react-boundary" | "window-error" | "unhandled-rejection" | "api-contract"

interface ClientErrorInput {
  message: string
  stack?: string
  route?: string
  source?: ClientErrorSource
  apiRequestId?: string
  status?: number
}

/** Sinh W3C `traceparent` (`00-<32hex>-<16hex>-01`) để nối request FE ↔ BE. */
export function createTraceparent(): string {
  const traceId = crypto.randomUUID().replaceAll("-", "")
  const spanId = crypto.randomUUID().replaceAll("-", "").slice(0, 16)
  return `00-${traceId}-${spanId}-01`
}

export function reportClientError(input: ClientErrorInput): void {
  void input
  // Đã gỡ đường ống gửi RUM/Observability; giữ API tương thích cho ErrorBoundary.
}

export function initClientTelemetry(): void {
  // Đã gỡ web-vitals & telemetry batching.
}
