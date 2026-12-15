type ClientErrorSource = "react-boundary" | "window-error" | "unhandled-rejection" | "api-contract"

interface ClientErrorInput {
  message: string
  stack?: string
  route?: string
  source?: ClientErrorSource
  apiRequestId?: string
  status?: number
}

export function createTraceparent(): string {
  const traceId = crypto.randomUUID().replaceAll("-", "")
  const spanId = crypto.randomUUID().replaceAll("-", "").slice(0, 16)
  return `00-${traceId}-${spanId}-01`
}

export function reportClientError(input: ClientErrorInput): void {
  void input
}

export function initClientTelemetry(): void {}
