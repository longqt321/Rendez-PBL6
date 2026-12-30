import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export type LegalTab = "terms" | "privacy"

interface LegalSectionProps {
  title: string
  children: React.ReactNode
}

function LegalSection({ title, children }: Readonly<LegalSectionProps>) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  )
}

function TermsSections({ onOpenPrivacy }: Readonly<{ onOpenPrivacy: () => void }>) {
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <LegalSection title="1. Chấp nhận điều khoản và điều kiện tài khoản">
        <p>
          Khi đăng ký hoặc sử dụng Rendez, bạn xác nhận đã đọc, hiểu và đồng ý tuân thủ Điều khoản
          sử dụng này cùng{" "}
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="font-medium text-primary underline underline-offset-2"
          >
            Chính sách bảo mật
          </button>
          . Bạn cần đủ năng lực hành vi dân sự theo quy định pháp luật (hoặc có sự đồng ý của người
          giám hộ hợp pháp).
        </p>
        <p>
          Mỗi tài khoản gắn với một địa chỉ email hợp lệ đã xác thực và tên định danh (@handle) duy
          nhất. Bạn chịu trách nhiệm bảo mật thông tin đăng nhập và mọi hoạt động phát sinh từ tài
          khoản của mình.
        </p>
      </LegalSection>

      <LegalSection title="2. Nội dung người dùng (UGC) và giấy phép hiển thị">
        <p>
          Bạn giữ quyền sở hữu đối với bài viết, đánh giá, ảnh, bộ sưu tập và đề xuất địa điểm mà
          bạn đăng tải, đồng thời cam kết nội dung dựa trên trải nghiệm thực tế và không xâm phạm
          quyền sở hữu trí tuệ hay quyền riêng tư của bên thứ ba.
        </p>
        <p>
          Khi đăng công khai trên Rendez, bạn cấp cho hệ thống quyền không độc quyền, miễn phí bản
          quyền để hiển thị, định dạng lại (như nén hoặc tạo ảnh thu nhỏ), lập chỉ mục tìm kiếm và
          phục vụ gợi ý địa điểm trong phạm vi nền tảng. Quyền này chấm dứt khi bạn xoá nội dung
          hoặc xoá tài khoản.
        </p>
      </LegalSection>

      <LegalSection title="3. Hành vi bị nghiêm cấm">
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>
            Đăng đánh giá giả mạo, mạo danh, thao túng xếp hạng, quảng cáo trái phép hoặc gửi nội
            dung lặp lại hàng loạt (spam).
          </li>
          <li>
            Đăng tải hình ảnh, bình luận mang tính quấy rối, thù ghét, xúc phạm danh dự, vi phạm
            pháp luật hoặc thuần phong mỹ tục.
          </li>
          <li>
            Thu thập dữ liệu tự động trái phép (scraping), can thiệp kỹ thuật, vượt giới hạn tốc độ
            (rate limit) hoặc phá hoại hoạt động hệ thống.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Dữ liệu vị trí và phòng nhóm cộng tác">
        <p>
          Tính năng khám phá theo khoảng cách và phòng nhóm sử dụng mốc địa danh bạn chọn hoặc tọa
          độ GPS khi bạn chủ động cấp quyền. Bạn có thể tắt hoặc thu hồi quyền vị trí bất kỳ lúc nào
          trên trình duyệt hoặc trong mục Cài đặt.
        </p>
      </LegalSection>

      <LegalSection title="5. Tính tham khảo và giới hạn trách nhiệm">
        <p>
          Thông tin địa điểm (giờ mở cửa, mức giá, trạng thái hoạt động, thực đơn) được tổng hợp từ
          dữ liệu công khai và đóng góp cộng đồng, chỉ mang tính tham khảo. Rendez không bảo đảm
          tính chính xác tuyệt đối theo thời gian thực và không chịu trách nhiệm đối với thiệt hại
          phát sinh từ việc thay đổi ngoài thực tế của địa điểm.
        </p>
      </LegalSection>

      <LegalSection title="6. Kiểm duyệt, tạm khoá và chấm dứt tài khoản">
        <p>
          Rendez có quyền rà soát, ẩn hoặc gỡ nội dung vi phạm và tạm khoá tài khoản vi phạm nghiêm
          trọng hoặc tái phạm nhiều lần (mọi thao tác quản trị đều được ghi nhận trong nhật ký kiểm
          toán). Bạn có thể tự xoá vĩnh viễn tài khoản bất kỳ lúc nào trong mục Cài đặt.
        </p>
      </LegalSection>

      <LegalSection title="7. Sửa đổi điều khoản và luật áp dụng">
        <p>
          Điều khoản này có thể được cập nhật khi tính năng hoặc quy định pháp luật thay đổi. Điều
          khoản được điều chỉnh và giải thích theo pháp luật nước Cộng hoà Xã hội Chủ nghĩa Việt
          Nam.
        </p>
      </LegalSection>
    </div>
  )
}

function PrivacySections() {
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <LegalSection title="1. Loại dữ liệu cá nhân được thu thập">
        <p>
          <strong>Dữ liệu cơ bản:</strong> địa chỉ email, tên hiển thị, @handle, ảnh đại diện/ảnh
          bìa, giới thiệu cá nhân và các nội dung bạn tạo (bài viết, bình luận, đánh giá, bộ sưu
          tập, danh sách theo dõi).
        </p>
        <p>
          <strong>Dữ liệu vị trí (khi bạn tự nguyện cấp quyền):</strong> tọa độ GPS hoặc mốc địa
          danh bạn chọn để tính khoảng cách và ghép phòng nhóm.
        </p>
        <p>
          <strong>Dữ liệu kỹ thuật:</strong> phiên đăng nhập (cookie xác thực), nhật ký truy cập cơ
          bản và địa chỉ IP nhằm phòng chống lạm dụng và bảo vệ hệ thống.
        </p>
      </LegalSection>

      <LegalSection title="2. Mục đích xử lý dữ liệu">
        <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
          <li>Tạo lập, xác thực và duy trì tài khoản; gửi email xác thực hoặc đặt lại mật khẩu.</li>
          <li>
            Hiển thị hồ sơ, nội dung cộng đồng và vận hành tính năng tìm kiếm, gợi ý quán phù hợp gu
            của bạn.
          </li>
          <li>
            Kiểm duyệt vi phạm, bảo mật hệ thống và ngăn chặn spam. Rendez không bán dữ liệu cá nhân
            cho bên thứ ba.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Phạm vi hiển thị và chia sẻ dữ liệu">
        <p>
          Hồ sơ công khai (tên, @handle, giới thiệu, bài đăng, đánh giá) hiển thị cho cộng đồng. Bạn
          có thể bật chế độ hồ sơ riêng tư trong mục Cài đặt để ẩn bài đăng và bộ sưu tập khỏi người
          khác. Email đăng nhập và mật khẩu (được băm an toàn) không bao giờ hiển thị công khai.
        </p>
        <p>
          Dữ liệu chỉ được xử lý qua các hạ tầng kỹ thuật cần thiết để vận hành dịch vụ (máy chủ lưu
          trữ, gửi email xác thực, lưu trữ ảnh và đăng nhập Google nếu bạn chọn) theo đúng mục đích
          nêu trên.
        </p>
      </LegalSection>

      <LegalSection title="4. Lưu trữ, bảo mật và thời gian giữ dữ liệu">
        <p>
          Mật khẩu được băm bằng thuật toán mật mã chuẩn; phiên đăng nhập được bảo vệ bằng cookie an
          toàn; tọa độ GPS đồng bộ được mã hoá trước khi lưu.
        </p>
        <p>
          Dữ liệu được lưu trong suốt thời gian tài khoản hoạt động. Khi bạn xoá nội dung hoặc xoá
          tài khoản trong mục Cài đặt, dữ liệu cá nhân sẽ bị xoá hoặc ẩn danh hoá, ảnh hồ sơ bị gỡ
          bỏ và toàn bộ phiên đăng nhập bị thu hồi.
        </p>
      </LegalSection>

      <LegalSection title="5. Quyền của chủ thể dữ liệu">
        <p>
          Theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân, bạn có quyền được biết, đồng ý
          hoặc rút lại sự đồng ý, xem, chỉnh sửa, xoá dữ liệu cá nhân của mình (thực hiện trực tiếp
          trong mục Cài đặt), hạn chế hoặc phản đối việc xử lý dữ liệu và khiếu nại theo quy định
          pháp luật.
        </p>
      </LegalSection>
    </div>
  )
}

interface TermsDialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  tab?: LegalTab
  onTabChange?: (tab: LegalTab) => void
  trigger?: React.ReactNode
  onAccept?: () => void
  acceptLabel?: string
}

export function TermsDialog({
  open,
  onOpenChange,
  tab,
  onTabChange,
  trigger,
  onAccept,
  acceptLabel = "Tôi đồng ý",
}: Readonly<TermsDialogProps>) {
  const [internalTab, setInternalTab] = useState<LegalTab>("terms")
  const activeTab = tab ?? internalTab
  const setActiveTab = (nextTab: LegalTab) => {
    if (onTabChange) {
      onTabChange(nextTab)
    } else {
      setInternalTab(nextTab)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogTrigger render={trigger as React.ReactElement} /> : null}
      <DialogContent className="max-h-[88dvh] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {activeTab === "terms" ? "Điều khoản sử dụng Rendez" : "Chính sách bảo mật Rendez"}
          </DialogTitle>
          <DialogDescription>
            {activeTab === "terms"
              ? "Quy định về tài khoản, nội dung cộng đồng và phạm vi sử dụng dịch vụ. Cập nhật lần cuối: 30/12/2026."
              : "Thông báo xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP. Cập nhật lần cuối: 30/12/2026."}
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(value: unknown) => {
            if (value === "terms" || value === "privacy") setActiveTab(value)
          }}
        >
          <TabsList className="w-full">
            <TabsTrigger value="terms">Điều khoản sử dụng</TabsTrigger>
            <TabsTrigger value="privacy">Chính sách bảo mật</TabsTrigger>
          </TabsList>

          <TabsContent value="terms" className="mt-3 max-h-[50dvh] overflow-y-auto pr-2">
            <TermsSections onOpenPrivacy={() => setActiveTab("privacy")} />
          </TabsContent>

          <TabsContent value="privacy" className="mt-3 max-h-[50dvh] overflow-y-auto pr-2">
            <PrivacySections />
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex-row flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
            Đóng
          </Button>
          {onAccept ? (
            <Button type="button" onClick={onAccept}>
              {acceptLabel}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
