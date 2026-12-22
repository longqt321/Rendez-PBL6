import { useState } from "react"
import { CheckIcon } from "lucide-react"
import { toast } from "sonner"
import { SurfaceCard } from "@/components/layout/page-primitives"
import { formatDateTime } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { DANANG_DISTRICTS } from "@/features/places/lib/danang-districts"
import { useUpdateTaste } from "@/features/taste/hooks/use-update-taste"
import {
  MAX_TASTE_DISTRICTS,
  normalizeTaste,
  TASTE_PRICE_OPTIONS,
  TASTE_VIBE_OPTIONS,
  type TasteProfile,
  type TasteVibe,
} from "@/features/taste/types/taste"

interface TasteProfileCardProps {
  readonly taste?: TasteProfile
}

export function TasteProfileCard({ taste }: TasteProfileCardProps) {
  const initial = normalizeTaste(taste)
  const [vibes, setVibes] = useState<TasteVibe[]>(initial.vibes)
  const [priceLevel, setPriceLevel] = useState<1 | 2 | 3 | null>(initial.priceLevel)
  const [districts, setDistricts] = useState<string[]>(initial.districts)
  const mutation = useUpdateTaste()

  function toggleVibe(id: TasteVibe) {
    setVibes((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  function toggleDistrict(name: string) {
    setDistricts((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= MAX_TASTE_DISTRICTS) return prev
      return [...prev, name]
    })
  }

  function handleSave() {
    mutation.mutate(
      { vibes, priceLevel, districts },
      {
        onSuccess: () => toast.success("Đã lưu gu ăn uống của bạn."),
        onError: (error) =>
          toast.error(error instanceof Error ? error.message : "Không lưu được gu ăn uống"),
      },
    )
  }

  return (
    <SurfaceCard>
      <FieldSet>
        <FieldLegend>Gu của bạn</FieldLegend>
        <FieldDescription>
          Chọn loại hình, mức giá và khu vực bạn thích để Rendez và phòng nhóm gợi ý đúng hơn.
        </FieldDescription>

        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">Loại hình yêu thích</p>
            <div className="flex flex-wrap gap-2">
              {TASTE_VIBE_OPTIONS.map((opt) => {
                const active = vibes.includes(opt.id)
                return (
                  <Button
                    key={opt.id}
                    type="button"
                    size="xs"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    onClick={() => toggleVibe(opt.id)}
                    className="rounded-full"
                  >
                    {active && <CheckIcon className="size-3" aria-hidden="true" />}
                    {opt.label}
                  </Button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">Mức giá mong muốn</p>
            <div className="flex flex-wrap gap-2">
              {TASTE_PRICE_OPTIONS.map((opt) => {
                const active = priceLevel === opt.id
                return (
                  <Button
                    key={opt.id}
                    type="button"
                    size="xs"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    onClick={() => setPriceLevel(active ? null : opt.id)}
                    className="rounded-full"
                  >
                    {opt.label}
                  </Button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">
              Khu vực quan tâm ({districts.length}/{MAX_TASTE_DISTRICTS})
            </p>
            <div className="flex flex-wrap gap-2">
              {DANANG_DISTRICTS.map((name) => {
                const active = districts.includes(name)
                const disabled = !active && districts.length >= MAX_TASTE_DISTRICTS
                return (
                  <Button
                    key={name}
                    type="button"
                    size="xs"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => toggleDistrict(name)}
                    className="rounded-full"
                  >
                    {active && <CheckIcon className="size-3" aria-hidden="true" />}
                    {name}
                  </Button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <p className="text-xs text-muted-foreground">
            {taste?.updatedAt
              ? `Cập nhật lần cuối: ${formatDateTime(taste.updatedAt)}`
              : "Bạn chưa thiết lập gu ăn uống."}
          </p>
          <Button type="button" onClick={handleSave} disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner aria-label="Đang lưu gu ăn uống" /> : null}
            Lưu gu
          </Button>
        </div>
      </FieldSet>
    </SurfaceCard>
  )
}
