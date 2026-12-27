import { CompassIcon } from "lucide-react"
import { SectionHeading } from "@/components/shared/section-heading"
import { useRecommendedPlaces } from "../hooks/use-recommended-places"
import { PlaceCard } from "./place-card"
import { PlaceCardSkeleton } from "./place-card-skeleton"

const RECOMMENDED_LIMIT = 6
const SKELETON_KEYS = Array.from({ length: 3 }, (_, index) => `rec-skeleton-${index}`)

export function RecommendedSection() {
  const { data, isPending, isError } = useRecommendedPlaces(RECOMMENDED_LIMIT)

  if (isError) return null
  if (isPending) {
    return (
      <section aria-busy="true" className="mt-6">
        <SectionHeading icon={<CompassIcon className="size-4 text-primary" aria-hidden="true" />}>
          Gợi ý cho bạn
        </SectionHeading>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SKELETON_KEYS.map((key) => (
            <PlaceCardSkeleton key={key} imageHeight={160} />
          ))}
        </div>
      </section>
    )
  }
  if (!data || data.length === 0) return null

  return (
    <section aria-labelledby="recommended-heading" className="mt-6">
      <SectionHeading
        id="recommended-heading"
        icon={<CompassIcon className="size-4 text-primary" aria-hidden="true" />}
      >
        Gợi ý cho bạn
      </SectionHeading>
      <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((place) => (
          <li key={place.id}>
            <PlaceCard place={place} variant="horizontal" className="h-full" />
          </li>
        ))}
      </ul>
    </section>
  )
}
