import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useChangePassword } from "@/features/auth/hooks/use-change-password"
import { SurfaceCard } from "@/components/layout/page-primitives"

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
    newPassword: z.string().min(8, "Mật khẩu mới cần ít nhất 8 ký tự").max(128),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu xác nhận không khớp",
  })

type ChangePasswordForm = z.infer<typeof changePasswordSchema>

export function ChangePasswordCard() {
  const changePasswordMutation = useChangePassword()
  const form = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  function onSubmit(values: ChangePasswordForm) {
    changePasswordMutation.mutate(
      {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      },
      {
        onSuccess: () => {
          form.reset()
          toast.success("Đã đổi mật khẩu thành công.")
        },
        onError: (error) => {
          toast.error(error instanceof Error ? error.message : "Không đổi được mật khẩu")
        },
      },
    )
  }

  return (
    <SurfaceCard>
      <form onSubmit={(e) => void form.handleSubmit(onSubmit)(e)} className="space-y-4">
        <FieldSet>
          <FieldLegend>Đổi mật khẩu</FieldLegend>
          <FieldDescription>
            Cập nhật mật khẩu đăng nhập định kỳ để bảo vệ tài khoản của bạn.
          </FieldDescription>
          <FieldGroup>
            <Field data-invalid={Boolean(form.formState.errors.currentPassword)}>
              <FieldLabel htmlFor="settings-current-password">Mật khẩu hiện tại</FieldLabel>
              <Input
                id="settings-current-password"
                type="password"
                autoComplete="current-password"
                aria-invalid={Boolean(form.formState.errors.currentPassword)}
                {...form.register("currentPassword")}
              />
              {form.formState.errors.currentPassword ? (
                <FieldError>{form.formState.errors.currentPassword.message}</FieldError>
              ) : null}
            </Field>
            <Field data-invalid={Boolean(form.formState.errors.newPassword)}>
              <FieldLabel htmlFor="settings-new-password">Mật khẩu mới</FieldLabel>
              <Input
                id="settings-new-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.newPassword)}
                {...form.register("newPassword")}
              />
              {form.formState.errors.newPassword ? (
                <FieldError>{form.formState.errors.newPassword.message}</FieldError>
              ) : null}
            </Field>
            <Field data-invalid={Boolean(form.formState.errors.confirmPassword)}>
              <FieldLabel htmlFor="settings-confirm-password">Xác nhận mật khẩu mới</FieldLabel>
              <Input
                id="settings-confirm-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                {...form.register("confirmPassword")}
              />
              {form.formState.errors.confirmPassword ? (
                <FieldError>{form.formState.errors.confirmPassword.message}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
        </FieldSet>
        <div className="flex justify-end">
          <Button type="submit" variant="outline" disabled={changePasswordMutation.isPending}>
            {changePasswordMutation.isPending ? <Spinner aria-label="Đang đổi mật khẩu" /> : null}
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </SurfaceCard>
  )
}
