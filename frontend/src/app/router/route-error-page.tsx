import { useEffect } from "react"
import { isRouteErrorResponse, Link, useRouteError } from "react-router"
import { TriangleAlertIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ApiError } from "@/lib/axios"
import { isChunkLoadError } from "@/lib/chunk-errors"
import { formatNumber } from "@/lib/format"
import { reportClientError } from "@/lib/telemetry"

export function RouteErrorPage() {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : null
  const isChunkError = isChunkLoadError(error)

  useEffect(() => {
    const message =
      error instanceof Error
        ? error.message
        : isRouteErrorResponse(error)
          ? `${error.status} ${error.statusText}`
          : "Route error"
    reportClientError({
      message,
      stack: error instanceof Error ? error.stack : undefined,
      source: "react-boundary",
      apiRequestId: error instanceof ApiError ? error.requestId : undefined,
      status: error instanceof ApiError ? error.status : (status ?? undefined),
    })
  }, [error, status])

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Empty className="max-w-md">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TriangleAlertIcon />
          </EmptyMedia>
          <EmptyTitle>
            {isChunkError ? "Ứng dụng vừa được cập nhật" : "Đã có lỗi xảy ra"}
          </EmptyTitle>
          <EmptyDescription>
            {isChunkError
              ? "Cần tải lại trang để nhận phiên bản mới nhất."
              : "Trang này không tải được. Thử lại hoặc quay về trang Khám phá."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {status === null ? null : (
            <p className="text-xs text-muted-foreground">Mã lỗi: {formatNumber(status)}</p>
          )}
          {isChunkError ? (
            <Button
              type="button"
              onClick={() => {
                window.location.reload()
              }}
            >
              Tải lại trang
            </Button>
          ) : null}
          <Button variant={isChunkError ? "outline" : "default"} render={<Link to="/discover" />}>
            Về trang Khám phá
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
