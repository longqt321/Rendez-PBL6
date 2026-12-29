import { SparklesIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Progress } from "@/components/ui/progress"
import type { Place } from "../types/place"

export function PlaceCardReason({ place }: Readonly<{ place: Place }>) {
  if (!place.explain) return null

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-label={`Vì sao gợi ý ${place.name}`}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
            }}
            className="h-6 gap-1 rounded-full bg-primary/10 px-2 text-xs font-medium text-primary hover:bg-primary/20"
          >
            <SparklesIcon className="size-3" aria-hidden="true" />
            <span>Lý do</span>
          </Button>
        }
      />
      <PopoverContent
        align="end"
        className="w-64 space-y-2.5 p-3 text-xs"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        <span className="font-semibold text-foreground">Vì sao gợi ý quán này?</span>
        <p className="text-muted-foreground">{place.explain.summary}</p>
        <div className="space-y-1.5 pt-0.5">
          {place.explain.factors.map((factor) => (
            <div key={factor.label} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-foreground/90">{factor.label}</span>
                <span className="font-semibold text-primary tabular-nums">{factor.pct}%</span>
              </div>
              <Progress value={factor.pct} className="h-1.5" />
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
