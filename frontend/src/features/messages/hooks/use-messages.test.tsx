import { afterEach, describe, expect, it, vi } from "vitest"
import { renderHook } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { env } from "@/lib/env"
import { useDirectMessageEvents } from "./use-messages"

class FakeEventSource {
  static instances: Array<{ url: string; init?: EventSourceInit; closed: boolean }> = []
  private record: { url: string; init?: EventSourceInit; closed: boolean }

  constructor(url: string, init?: EventSourceInit) {
    this.record = { url, init, closed: false }
    FakeEventSource.instances.push(this.record)
  }

  addEventListener(): void {}
  close(): void {
    this.record.closed = true
  }
}

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
}

describe("useDirectMessageEvents", () => {
  const originalEnableMocks = env.enableMocks
  const originalApiBaseUrl = env.apiBaseUrl

  afterEach(() => {
    FakeEventSource.instances = []
    vi.unstubAllGlobals()
    ;(env as { enableMocks: boolean }).enableMocks = originalEnableMocks
    ;(env as { apiBaseUrl: string }).apiBaseUrl = originalApiBaseUrl
  })

  it("không mở EventSource khi đang ở chế độ mock", () => {
    vi.stubGlobal("EventSource", FakeEventSource)
    ;(env as { enableMocks: boolean }).enableMocks = true

    renderHook(() => useDirectMessageEvents(), { wrapper: createWrapper() })
    expect(FakeEventSource.instances).toHaveLength(0)
  })

  it("dùng env.apiBaseUrl với withCredentials khi kết nối SSE thật và đóng sạch khi unmount", () => {
    vi.stubGlobal("EventSource", FakeEventSource)
    ;(env as { enableMocks: boolean }).enableMocks = false
    ;(env as { apiBaseUrl: string }).apiBaseUrl = "https://api.rendez.test/v1/"

    const { unmount } = renderHook(() => useDirectMessageEvents(), { wrapper: createWrapper() })
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.instances[0]).toMatchObject({
      url: "https://api.rendez.test/v1/messages/events",
      init: { withCredentials: true },
      closed: false,
    })

    unmount()
    expect(FakeEventSource.instances[0]?.closed).toBe(true)
  })
})
