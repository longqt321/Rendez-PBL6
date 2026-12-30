import { toast } from "sonner"
import { SurfaceCard } from "@/components/layout/page-primitives"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import {
  useNotificationPrefs,
  useUpdateNotificationPrefs,
  type NotificationPrefs,
} from "@/features/settings/hooks/use-notification-prefs"

export function NotificationPrefsCard() {
  const { data: prefs, isLoading } = useNotificationPrefs()
  const updateMutation = useUpdateNotificationPrefs()

  const handleToggle = (key: keyof NotificationPrefs, val: boolean) => {
    updateMutation.mutate(
      { [key]: val },
      {
        onSuccess: () => toast.success("Đã lưu cài đặt thông báo"),
        onError: () => toast.error("Không lưu được cài đặt thông báo"),
      },
    )
  }

  return (
    <SurfaceCard>
      <FieldSet>
        <FieldLegend>Cài đặt thông báo</FieldLegend>
        <FieldDescription>Chọn loại thông báo bạn muốn nhận.</FieldDescription>

        <FieldGroup>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="pref-room">Hoạt động phòng nhóm</FieldLabel>
              <FieldDescription>
                Thành viên mới, quán đề xuất mới, kết quả chốt phòng.
              </FieldDescription>
            </FieldContent>
            <Switch
              id="pref-room"
              disabled={isLoading || updateMutation.isPending}
              checked={prefs?.roomActivity !== false}
              onCheckedChange={(val) => handleToggle("roomActivity", val)}
            />
          </Field>
        </FieldGroup>
      </FieldSet>
    </SurfaceCard>
  )
}
