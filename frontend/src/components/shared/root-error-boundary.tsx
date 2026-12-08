import { Component, type ErrorInfo, type ReactNode } from "react"
import { Button } from "@/components/ui/button"

interface RootErrorBoundaryProps {
  readonly children: ReactNode
}

interface RootErrorBoundaryState {
  hasError: boolean
}

export class RootErrorBoundary extends Component<RootErrorBoundaryProps, RootErrorBoundaryState> {
  state: RootErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): RootErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[RootErrorBoundary]", error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
          <h1 className="text-2xl font-bold">Đã có sự cố hiển thị</h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Ứng dụng gặp lỗi không mong muốn. Vui lòng tải lại trang để tiếp tục.
          </p>
          <Button type="button" onClick={() => window.location.reload()}>
            Tải lại trang
          </Button>
        </main>
      )
    }
    return this.props.children
  }
}
