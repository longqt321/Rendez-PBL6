import { useState } from "react"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { SurfaceCard } from "@/components/layout/page-primitives"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useDeleteAccount } from "@/features/auth/hooks/use-delete-account"

export function DeleteAccountCard({ handle }: Readonly<{ handle: string }>) {
  const deleteAccount = useDeleteAccount()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState("")

  const isMatchHandle =
    deleteConfirmText.trim() === `@${handle}` || deleteConfirmText.trim() === handle

  return (
    <SurfaceCard variant="danger">
      <FieldSet>
        <FieldLegend variant="label" className="text-destructive">
          Vùng nguy hiểm · Xoá tài khoản
        </FieldLegend>
        <FieldDescription>
          Tài khoản sẽ bị vô hiệu hoá và đăng xuất khỏi mọi thiết bị. Bài đăng và bình luận cũ vẫn
          được giữ lại nhưng hồ sơ không còn hiển thị.
        </FieldDescription>
        <AlertDialog
          open={confirmDelete}
          onOpenChange={(open) => {
            setConfirmDelete(open)
            if (!open) setDeleteConfirmText("")
          }}
        >
          <AlertDialogTrigger
            render={
              <Button type="button" variant="destructive" disabled={deleteAccount.isPending} />
            }
          >
            Xoá tài khoản
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xoá tài khoản?</AlertDialogTitle>
              <AlertDialogDescription>
                Hành động này không thể hoàn tác. Hồ sơ của bạn sẽ bị vô hiệu hoá, đồng thời giải
                phóng @{handle} và email để có thể sử dụng lại sau này.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="py-2">
              <Field>
                <FieldLabel htmlFor="confirm-handle-delete" className="text-xs font-medium">
                  Nhập chính xác <span className="font-bold text-destructive">@{handle}</span> để
                  xác nhận:
                </FieldLabel>
                <Input
                  id="confirm-handle-delete"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={`@${handle}`}
                  autoComplete="off"
                />
              </Field>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDeleteConfirmText("")}>Huỷ</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={!isMatchHandle || deleteAccount.isPending}
                onClick={() => {
                  deleteAccount.mutate(undefined, {
                    onSuccess: () => {
                      setConfirmDelete(false)
                      toast.success("Đã xoá tài khoản thành công.")
                      void navigate("/login")
                    },
                    onError: (error) => toast.error(error.message),
                  })
                }}
              >
                Xác nhận xoá tài khoản
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </FieldSet>
    </SurfaceCard>
  )
}
