import type { AdminReport } from "@rendez/schema"
import { ArrowRightIcon, FlagIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { REPORT_REASON_META } from "@/features/places/lib/report-meta"
import { formatNumber, formatRelativeTime } from "@/lib/format"
import type { AdminTabKey } from "../overview-tab"

export function OverviewRecentPanel({
  pendingCount,
  pendingReports,
  onSelectTab,
  className,
}: Readonly<{
  pendingCount: number
  pendingReports: readonly AdminReport[]
  onSelectTab: (tab: AdminTabKey) => void
  className?: string
}>) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-base">Báo cáo chờ xử lý gần đây</CardTitle>
          <CardDescription>Hàng đợi báo cáo vi phạm mới nhất</CardDescription>
        </div>
        <Badge variant={pendingCount > 0 ? "destructive" : "secondary"} className="gap-1 text-xs">
          <FlagIcon className="size-3.5" aria-hidden="true" />
          {formatNumber(pendingCount)} chờ xử lý
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        {pendingReports.length === 0 ? (
          <CardDescription className="py-8 text-center">
            Không có báo cáo chờ xử lý.
          </CardDescription>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table aria-label="Báo cáo chờ xử lý gần nhất">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Địa điểm</TableHead>
                  <TableHead>Lý do</TableHead>
                  <TableHead>Người báo cáo</TableHead>
                  <TableHead className="text-right">Thời gian</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingReports.map((report) => (
                  <TableRow
                    key={report.id}
                    className="cursor-pointer"
                    onClick={() => onSelectTab("reports")}
                  >
                    <TableCell className="max-w-44 truncate font-medium">
                      {report.placeName}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {REPORT_REASON_META[report.reason].label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      @{report.reporterHandle}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                      {formatRelativeTime(report.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={() => onSelectTab("reports")}>
            Tất cả báo cáo
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
