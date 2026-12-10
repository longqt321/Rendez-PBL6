import { QueryClientContext, type QueryClient } from "@tanstack/react-query"
import { CheckIcon, SparklesIcon, XIcon } from "lucide-react"
import { useContext, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { useMe } from "@/features/profile/hooks/use-me"
import { emitOnboardingComplete, trackEvent } from "@/lib/events"
import { cn } from "@/lib/utils"

const ONBOARDING_STORAGE_PREFIX = "rendez_onboarding_done:"

const VIBE_OPTIONS = [
  { id: "cafe", label: "Cà phê & Làm việc" },
  { id: "restaurant", label: "Đặc sản & Hải sản" },
  { id: "street-food", label: "Ăn vặt đường phố" },
  { id: "bar", label: "Bar & Chill tối" },
  { id: "dessert", label: "Trà sữa & Tráng miệng" },
] as const

const PRICE_OPTIONS = [
  { id: "1", label: "Bình dân (<100k)" },
  { id: "2", label: "Vừa phải (100–200k)" },
  { id: "3", label: "Cao cấp (>200k)" },
] as const

const DISTRICT_OPTIONS = [
  "Hải Châu",
  "An Hải",
  "Sơn Trà",
  "Thanh Khê",
  "Ngũ Hành Sơn",
  "Liên Chiểu",
] as const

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
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

export function OnboardingBanner() {
  const queryClient = useContext(QueryClientContext)
  if (!queryClient) return null
  return <OnboardingBannerInner queryClient={queryClient} />
}

function OnboardingBannerInner({ queryClient }: Readonly<{ queryClient: QueryClient }>) {
  const { data: me, isPending: mePending } = useMe()
  const [dismissed, setDismissed] = useState(false)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [vibes, setVibes] = useState<string[]>([])
  const [priceLevel, setPriceLevel] = useState<string | null>(null)
  const [district, setDistrict] = useState<string | null>(null)

  const userId = me?.id ?? null
  const hasPriorActivity = Boolean(me && (me.postCount > 0 || me.followingCount > 0))

  useEffect(() => {
    if (userId && hasPriorActivity) {
      writeDoneFlag(userId)
    }
  }, [userId, hasPriorActivity])

  if (mePending || !me || dismissed || hasPriorActivity || readDoneFlag(me.id)) {
    return null
  }

  function finish(skipped = false, finalDistrict: string | null = district) {
    writeDoneFlag(me!.id)
    setDismissed(true)
    if (skipped) {
      trackEvent({ eventType: "onboarding_skipped" })
    } else {
      emitOnboardingComplete({ vibes, priceLevel, district: finalDistrict })
      void queryClient.invalidateQueries({ queryKey: ["recommended-places"] })
    }
  }

  function toggleVibe(id: string) {
    setVibes((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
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
          VIBE_OPTIONS.map((opt) => {
            const active = vibes.includes(opt.id)
            return (
              <Button
                key={opt.id}
                type="button"
                size="xs"
                variant={active ? "default" : "outline"}
                onClick={() => toggleVibe(opt.id)}
                className={cn("rounded-full", active && "font-semibold")}
              >
                {active && <CheckIcon className="size-3" aria-hidden="true" />}
                {opt.label}
              </Button>
            )
          })}

        {step === 2 &&
          PRICE_OPTIONS.map((opt) => (
            <Button
              key={opt.id}
              type="button"
              size="xs"
              variant={priceLevel === opt.id ? "default" : "outline"}
              onClick={() => {
                setPriceLevel(opt.id)
                setStep(3)
              }}
              className="rounded-full"
            >
              {opt.label}
            </Button>
          ))}

        {step === 3 &&
          DISTRICT_OPTIONS.map((dist) => (
            <Button
              key={dist}
              type="button"
              size="xs"
              variant={district === dist ? "default" : "outline"}
              onClick={() => {
                setDistrict(dist)
                finish(false, dist)
              }}
              className="rounded-full"
            >
              {dist}
            </Button>
          ))}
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
        {step === 3 && (
          <Button type="button" size="xs" onClick={() => finish(false)}>
            Hoàn tất
          </Button>
        )}
      </div>
    </section>
  )
}
