import { QueryClientContext, type QueryClient } from "@tanstack/react-query"
import { CheckIcon, SparklesIcon, XIcon } from "lucide-react"
import { useContext, useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DANANG_DISTRICTS } from "@/features/places/lib/danang-districts"
import { meQueryKey, useMe } from "@/features/profile/hooks/use-me"
import type { UserProfile } from "@/features/profile/types/profile"
import { updateTaste } from "@/features/taste/api/update-taste"
import { clearLocalTaste, readLocalTaste, writeLocalTaste } from "@/features/taste/lib/local-taste"
import {
  hasTasteSelection,
  MAX_TASTE_DISTRICTS,
  normalizeTaste,
  TASTE_PRICE_OPTIONS,
  TASTE_VIBE_OPTIONS,
  type TasteProfile,
  type UpdateTasteInput,
} from "@/features/taste/types/taste"
import { emitOnboardingComplete, trackEvent } from "@/lib/events"
import { cn } from "@/lib/utils"

const ONBOARDING_STORAGE_PREFIX = "rendez_onboarding_done:"

function storageKeyForUser(userId: string): string {
  return `${ONBOARDING_STORAGE_PREFIX}${userId}`
}

function readDoneFlag(userId: string): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(storageKeyForUser(userId)) === "1"
    )
  } catch {
    return false
  }
}

function writeDoneFlag(userId: string): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(storageKeyForUser(userId), "1")
    }
  } catch {
    return
  }
}

export function OnboardingBanner() {
  const queryClient = useContext(QueryClientContext)
  if (!queryClient) return null
  return <OnboardingBannerInner queryClient={queryClient} />
}

function OnboardingBannerInner({ queryClient }: Readonly<{ queryClient: QueryClient }>) {
  const { data: me, isPending: mePending } = useMe()
  const userId = me?.id ?? null
  const hasPriorActivity = Boolean(me && (me.postCount > 0 || me.followingCount > 0))

  useEffect(() => {
    if (userId && hasPriorActivity) {
      writeDoneFlag(userId)
    }
  }, [userId, hasPriorActivity])

  if (mePending || !me || hasPriorActivity || readDoneFlag(me.id)) {
    return null
  }
  return <OnboardingBannerForm key={me.id} me={me} queryClient={queryClient} />
}

function OnboardingBannerForm({
  me,
  queryClient,
}: Readonly<{ me: UserProfile; queryClient: QueryClient }>) {
  const serverTaste = me.taste && hasTasteSelection(me.taste) ? normalizeTaste(me.taste) : null
  const initial = serverTaste ?? readLocalTaste(me.id)
  const [dismissed, setDismissed] = useState(false)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [vibes, setVibes] = useState<string[]>(initial?.vibes ?? [])
  const [priceLevel, setPriceLevel] = useState<string | null>(
    initial?.priceLevel ? String(initial.priceLevel) : null,
  )
  const [districts, setDistricts] = useState<string[]>(initial?.districts ?? [])

  if (dismissed) return null

  function finish(skipped = false, finalDistricts: string[] = districts) {
    const currentUserId = me.id
    writeDoneFlag(currentUserId)
    setDismissed(true)
    if (skipped) {
      trackEvent({ eventType: "onboarding_skipped" })
      return
    }
    emitOnboardingComplete({ vibes, priceLevel, district: finalDistricts[0] ?? null })
    void queryClient.invalidateQueries({ queryKey: ["recommended-places"] })

    const payload: UpdateTasteInput = {
      vibes: vibes as UpdateTasteInput["vibes"],
      priceLevel: priceLevel ? (Number(priceLevel) as 1 | 2 | 3) : null,
      districts: finalDistricts,
    }
    void updateTaste(payload)
      .then(({ taste }) => {
        clearLocalTaste(currentUserId)
        queryClient.setQueryData<UserProfile>(meQueryKey, (previous) =>
          previous ? { ...previous, taste } : previous,
        )
      })
      .catch(() => {
        const fallback: TasteProfile = { ...payload, updatedAt: new Date().toISOString() }
        writeLocalTaste(currentUserId, fallback)
        queryClient.setQueryData<UserProfile>(meQueryKey, (previous) =>
          previous ? { ...previous, taste: fallback } : previous,
        )
        toast.error("Không lưu được gu lên máy chủ, đã lưu tạm trên thiết bị.")
      })
  }

  function toggleVibe(id: string) {
    setVibes((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  function toggleDistrict(name: string) {
    setDistricts((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= MAX_TASTE_DISTRICTS) return prev
      return [...prev, name]
    })
  }

  return (
    <section
      aria-label="Cá nhân hoá gợi ý nhanh"
      className="mt-5 rounded-surface border border-primary/25 bg-primary/5 p-4 shadow-(--shadow-soft)"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <SparklesIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">
              Chọn gu ăn uống Đà Nẵng (Bước {step}/3)
            </h2>
            <p className="text-xs text-muted-foreground">
              Giúp Rendez gợi ý đúng quán ngay từ lần đầu mà không cần tìm thủ công.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label="Bỏ qua chọn gu"
          onClick={() => finish(true)}
        >
          <XIcon className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {step === 1 &&
          TASTE_VIBE_OPTIONS.map((opt) => {
            const active = vibes.includes(opt.id)
            return (
              <Button
                key={opt.id}
                type="button"
                size="xs"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => toggleVibe(opt.id)}
                className={cn("rounded-full", active && "font-semibold")}
              >
                {active && <CheckIcon className="size-3" aria-hidden="true" />}
                {opt.label}
              </Button>
            )
          })}

        {step === 2 &&
          TASTE_PRICE_OPTIONS.map((opt) => {
            const active = priceLevel === String(opt.id)
            return (
              <Button
                key={opt.id}
                type="button"
                size="xs"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => {
                  setPriceLevel(String(opt.id))
                  setStep(3)
                }}
                className="rounded-full"
              >
                {opt.label}
              </Button>
            )
          })}

        {step === 3 &&
          DANANG_DISTRICTS.map((dist) => {
            const active = districts.includes(dist)
            return (
              <Button
                key={dist}
                type="button"
                size="xs"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => toggleDistrict(dist)}
                className="rounded-full"
              >
                {active && <CheckIcon className="size-3" aria-hidden="true" />}
                {dist}
              </Button>
            )
          })}
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        {step > 1 && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
          >
            Quay lại
          </Button>
        )}
        {step === 1 && (
          <Button type="button" size="xs" onClick={() => setStep(2)}>
            Tiếp theo
          </Button>
        )}
        {step === 2 && (
          <Button type="button" size="xs" variant="outline" onClick={() => setStep(3)}>
            Bỏ qua bước này
          </Button>
        )}
        {step < 3 && (
          <Button type="button" size="xs" variant="ghost" onClick={() => finish(true)}>
            Bỏ qua tất cả
          </Button>
        )}
        {step === 3 && (
          <Button type="button" size="xs" onClick={() => finish(false)}>
            Hoàn tất
          </Button>
        )}
      </div>
    </section>
  )
}
