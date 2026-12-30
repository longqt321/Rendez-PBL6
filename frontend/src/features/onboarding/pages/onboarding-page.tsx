import { useState, type ReactNode } from "react"
import { Navigate, useNavigate } from "react-router"
import { parseAsString, useQueryState } from "nuqs"
import { CheckIcon, CompassIcon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { DANANG_DISTRICTS } from "@/features/places/lib/danang-districts"
import { useMe } from "@/features/profile/hooks/use-me"
import { safeRedirectPath } from "@/features/auth/lib/safe-redirect"
import { cn } from "@/lib/utils"
import { useCompleteOnboarding } from "../hooks/use-complete-onboarding"
import {
  EMPTY_ONBOARDING_DRAFT,
  toggleInList,
  validateOnboardingStage,
  type OnboardingDraft,
  type OnboardingStage,
} from "../lib/validation"
import {
  ONBOARDING_AMENITY_OPTIONS,
  ONBOARDING_COMPANION_OPTIONS,
  ONBOARDING_LIMITS,
  ONBOARDING_NEED_OPTIONS,
  ONBOARDING_PRICE_OPTIONS,
  ONBOARDING_TIME_SLOT_OPTIONS,
  ONBOARDING_VIBE_OPTIONS,
  type OnboardingCompleteInput,
} from "../types/onboarding"

const STAGES: readonly { readonly id: OnboardingStage; readonly label: string }[] = [
  { id: 1, label: "Sở thích" },
  { id: 2, label: "Nhu cầu" },
  { id: 3, label: "Đi cùng ai" },
]

const STAGE_CONTENT: Record<
  OnboardingStage,
  { readonly title: string; readonly description: string }
> = {
  1: {
    title: "Sở thích của bạn",
    description: "Chọn những loại hình và trải nghiệm bạn thích để Rendez hiểu gu của bạn.",
  },
  2: {
    title: "Nhu cầu và thời gian",
    description: "Bạn thường đi để làm gì, vào lúc nào và cần tiện ích gì?",
  },
  3: {
    title: "Đi cùng ai?",
    description: "Chọn những nhóm người bạn thường đi cùng để gợi ý phù hợp hơn.",
  },
}

interface OptionToggleProps {
  readonly label: string
  readonly active: boolean
  readonly disabled?: boolean
  readonly onToggle: () => void
}

function OptionToggle({ label, active, disabled = false, onToggle }: OptionToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "flex min-h-11 items-center justify-between gap-2 rounded-control border px-3.5 py-2.5 text-left text-sm font-medium transition-colors outline-none",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        "disabled:cursor-not-allowed disabled:opacity-45",
        active
          ? "border-primary bg-primary/10 text-foreground shadow-sm"
          : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/50",
      )}
    >
      <span>{label}</span>
      {active ? <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
    </button>
  )
}

interface OptionGroupProps {
  readonly legend: string
  readonly hint?: ReactNode
  readonly children: ReactNode
  readonly variant?: "toggles" | "radios"
  readonly labelledBy?: string
}

function OptionGroup({
  legend,
  hint,
  children,
  variant = "toggles",
  labelledBy,
}: OptionGroupProps) {
  const headingId = labelledBy ?? `onboarding-group-${legend.replace(/\s+/g, "-")}`
  return (
    <fieldset className="min-w-0">
      <legend id={headingId} className="text-sm font-semibold text-foreground">
        {legend}
      </legend>
      {hint ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
      <div
        role={variant === "radios" ? "radiogroup" : "group"}
        aria-labelledby={headingId}
        className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      >
        {children}
      </div>
    </fieldset>
  )
}

function PriceOption({
  label,
  active,
  onSelect,
}: Readonly<{ label: string; active: boolean; onSelect: () => void }>) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cn(
        "flex min-h-11 items-center justify-between gap-2 rounded-control border px-3.5 py-2.5 text-left text-sm font-medium transition-colors outline-none",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "border-primary bg-primary/10 text-foreground shadow-sm"
          : "border-border bg-card text-foreground hover:border-primary/45 hover:bg-muted/50",
      )}
    >
      <span>{label}</span>
      {active ? <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
    </button>
  )
}

function StageFields({
  stage,
  draft,
  update,
}: Readonly<{
  stage: OnboardingStage
  draft: OnboardingDraft
  update: <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => void
}>) {
  if (stage === 1) {
    const districtsAtLimit = draft.districts.length >= ONBOARDING_LIMITS.maxDistricts
    return (
      <div className="space-y-7">
        <OptionGroup
          legend={`Loại hình yêu thích (${draft.vibes.length}/${ONBOARDING_VIBE_OPTIONS.length})`}
          hint={`Chọn ít nhất ${ONBOARDING_LIMITS.minVibes} sở thích.`}
        >
          {ONBOARDING_VIBE_OPTIONS.map((option) => (
            <OptionToggle
              key={option.id}
              label={option.label}
              active={draft.vibes.includes(option.id)}
              onToggle={() => update("vibes", toggleInList(draft.vibes, option.id))}
            />
          ))}
        </OptionGroup>

        <OptionGroup
          legend="Mức giá mong muốn"
          hint="Chọn một mức giá bạn thấy thoải mái nhất."
          variant="radios"
        >
          {ONBOARDING_PRICE_OPTIONS.map((option) => (
            <PriceOption
              key={option.id}
              label={option.label}
              active={draft.priceLevel === Number(option.id)}
              onSelect={() =>
                update("priceLevel", Number(option.id) as OnboardingDraft["priceLevel"])
              }
            />
          ))}
        </OptionGroup>

        <OptionGroup
          legend={`Khu vực quan tâm (${draft.districts.length}/${ONBOARDING_LIMITS.maxDistricts})`}
          hint="Không bắt buộc. Chọn tối đa 6 quận/huyện tại Đà Nẵng."
        >
          {DANANG_DISTRICTS.map((district) => {
            const active = draft.districts.includes(district)
            return (
              <OptionToggle
                key={district}
                label={district}
                active={active}
                disabled={!active && districtsAtLimit}
                onToggle={() =>
                  update(
                    "districts",
                    toggleInList(draft.districts, district, ONBOARDING_LIMITS.maxDistricts),
                  )
                }
              />
            )
          })}
        </OptionGroup>
      </div>
    )
  }

  if (stage === 2) {
    const needsAtLimit = draft.needs.length >= ONBOARDING_LIMITS.maxNeeds
    const timeAtLimit = draft.timeSlots.length >= ONBOARDING_LIMITS.maxTimeSlots
    const amenitiesAtLimit = draft.amenities.length >= ONBOARDING_LIMITS.maxAmenities
    return (
      <div className="space-y-7">
        <OptionGroup
          legend={`Bạn thường đi để làm gì? (${draft.needs.length}/${ONBOARDING_LIMITS.maxNeeds})`}
          hint={`Chọn từ ${ONBOARDING_LIMITS.minNeeds} đến ${ONBOARDING_LIMITS.maxNeeds} nhu cầu.`}
        >
          {ONBOARDING_NEED_OPTIONS.map((option) => {
            const active = draft.needs.includes(option.id)
            return (
              <OptionToggle
                key={option.id}
                label={option.label}
                active={active}
                disabled={!active && needsAtLimit}
                onToggle={() =>
                  update("needs", toggleInList(draft.needs, option.id, ONBOARDING_LIMITS.maxNeeds))
                }
              />
            )
          })}
        </OptionGroup>

        <OptionGroup
          legend={`Khung giờ thường đi (${draft.timeSlots.length}/${ONBOARDING_LIMITS.maxTimeSlots})`}
          hint={`Chọn từ ${ONBOARDING_LIMITS.minTimeSlots} đến ${ONBOARDING_LIMITS.maxTimeSlots} khung giờ.`}
        >
          {ONBOARDING_TIME_SLOT_OPTIONS.map((option) => {
            const active = draft.timeSlots.includes(option.id)
            return (
              <OptionToggle
                key={option.id}
                label={option.label}
                active={active}
                disabled={!active && timeAtLimit}
                onToggle={() =>
                  update(
                    "timeSlots",
                    toggleInList(draft.timeSlots, option.id, ONBOARDING_LIMITS.maxTimeSlots),
                  )
                }
              />
            )
          })}
        </OptionGroup>

        <OptionGroup
          legend={`Tiện ích ưu tiên (${draft.amenities.length}/${ONBOARDING_LIMITS.maxAmenities})`}
          hint="Không bắt buộc. Chọn tối đa 6 tiện ích bạn hay cần."
        >
          {ONBOARDING_AMENITY_OPTIONS.map((option) => {
            const active = draft.amenities.includes(option.id)
            return (
              <OptionToggle
                key={option.id}
                label={option.label}
                active={active}
                disabled={!active && amenitiesAtLimit}
                onToggle={() =>
                  update(
                    "amenities",
                    toggleInList(draft.amenities, option.id, ONBOARDING_LIMITS.maxAmenities),
                  )
                }
              />
            )
          })}
        </OptionGroup>
      </div>
    )
  }

  const companionsAtLimit = draft.companions.length >= ONBOARDING_LIMITS.maxCompanions
  return (
    <OptionGroup
      legend={`Bạn thường đi cùng ai? (${draft.companions.length}/${ONBOARDING_LIMITS.maxCompanions})`}
      hint={`Chọn từ ${ONBOARDING_LIMITS.minCompanions} đến ${ONBOARDING_LIMITS.maxCompanions} nhóm người đi cùng.`}
    >
      {ONBOARDING_COMPANION_OPTIONS.map((option) => {
        const active = draft.companions.includes(option.id)
        return (
          <OptionToggle
            key={option.id}
            label={option.label}
            active={active}
            disabled={!active && companionsAtLimit}
            onToggle={() =>
              update(
                "companions",
                toggleInList(draft.companions, option.id, ONBOARDING_LIMITS.maxCompanions),
              )
            }
          />
        )
      })}
    </OptionGroup>
  )
}

export function OnboardingPage() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const [nextParam] = useQueryState("next", parseAsString)
  const destination = safeRedirectPath(nextParam) ?? "/discover"
  const complete = useCompleteOnboarding()

  const [stage, setStage] = useState<OnboardingStage>(1)
  const [draft, setDraft] = useState<OnboardingDraft>(EMPTY_ONBOARDING_DRAFT)
  const [errors, setErrors] = useState<string[]>([])
  const [submitError, setSubmitError] = useState<string | null>(null)

  if (me?.onboardingCompleted === true) {
    return <Navigate to={destination} replace />
  }

  const update = <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }))
    setErrors([])
    setSubmitError(null)
  }

  const goNext = () => {
    const stageErrors = validateOnboardingStage(stage, draft)
    if (stageErrors.length > 0) {
      setErrors(stageErrors)
      return
    }
    setErrors([])
    if (stage < 3) {
      setStage((previous) => (previous + 1) as OnboardingStage)
    }
  }

  const goBack = () => {
    setErrors([])
    setSubmitError(null)
    if (stage > 1) setStage((previous) => (previous - 1) as OnboardingStage)
  }

  const submit = () => {
    const stageErrors = validateOnboardingStage(3, draft)
    if (stageErrors.length > 0) {
      setErrors(stageErrors)
      return
    }
    if (draft.priceLevel === null) {
      setStage(1)
      setErrors(["Chọn mức giá mong muốn"])
      return
    }
    const payload: OnboardingCompleteInput = {
      vibes: draft.vibes,
      priceLevel: draft.priceLevel,
      districts: draft.districts,
      needs: draft.needs,
      timeSlots: draft.timeSlots,
      amenities: draft.amenities,
      companions: draft.companions,
    }
    setErrors([])
    setSubmitError(null)
    complete.mutate(payload, {
      onSuccess: () => {
        void navigate(destination, { replace: true })
      },
      onError: (error) => {
        const message =
          error instanceof Error && error.message.length > 0
            ? error.message
            : "Không lưu được thiết lập, vui lòng thử lại."
        setSubmitError(message)
        toast.error("Không thể hoàn tất thiết lập", { description: message })
      },
    })
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (stage < 3) {
      goNext()
      return
    }
    submit()
  }

  const content = STAGE_CONTENT[stage]

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-border/70 bg-background/90">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-control bg-primary text-sm font-bold text-primary-foreground"
            >
              <CompassIcon className="size-4" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">Rendez</span>
          </div>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            Bước {stage}/3
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <nav aria-label="Tiến độ thiết lập" className="mb-8">
          <ol className="grid grid-cols-3 gap-2 sm:gap-3">
            {STAGES.map((item) => {
              const isCurrent = item.id === stage
              const isComplete = item.id < stage
              return (
                <li key={item.id} className="min-w-0">
                  <div
                    aria-current={isCurrent ? "step" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-control border px-2.5 py-2 text-xs font-medium transition-colors sm:px-3",
                      isCurrent
                        ? "border-primary bg-primary/10 text-foreground"
                        : isComplete
                          ? "border-primary/35 bg-primary/5 text-foreground"
                          : "border-border bg-muted/30 text-muted-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums",
                        isCurrent || isComplete
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {isComplete ? <CheckIcon className="size-3" aria-hidden="true" /> : item.id}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        </nav>

        <section
          aria-labelledby="onboarding-stage-title"
          className="rounded-surface border border-border/80 bg-card p-5 shadow-(--shadow-soft) sm:p-7"
        >
          <div className="mb-6">
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              Bước {stage}/3
            </p>
            <h1
              id="onboarding-stage-title"
              className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl"
            >
              {content.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {content.description}
            </p>
          </div>

          <form noValidate onSubmit={handleSubmit}>
            <StageFields stage={stage} draft={draft} update={update} />

            {errors.length > 0 ? (
              <div
                role="alert"
                className="mt-6 rounded-control border border-destructive/35 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
              >
                <ul className="space-y-1">
                  {errors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {submitError && stage === 3 ? (
              <Alert variant="destructive" className="mt-6">
                <AlertTitle>Không thể hoàn tất thiết lập</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                  <span>{submitError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={complete.isPending}
                    onClick={submit}
                  >
                    Thử lại
                  </Button>
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
              {stage > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  disabled={complete.isPending}
                  onClick={goBack}
                >
                  Quay lại
                </Button>
              ) : (
                <span className="hidden sm:block" />
              )}

              {stage < 3 ? (
                <Button type="submit" size="lg" className="w-full sm:w-auto">
                  Tiếp theo
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="lg"
                  disabled={complete.isPending}
                  className="w-full sm:w-auto"
                >
                  {complete.isPending ? (
                    <>
                      <Spinner aria-label="Đang lưu thiết lập" /> Đang lưu…
                    </>
                  ) : (
                    "Hoàn tất"
                  )}
                </Button>
              )}
            </div>
          </form>
        </section>
      </main>
    </div>
  )
}
