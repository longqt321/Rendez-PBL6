import { CheckIcon, MapPinIcon, XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { SafeImage } from "@/components/shared/safe-image"
import { SectionHeading } from "@/components/shared/section-heading"
import { categoryLabel } from "@/features/places/lib/category-meta"
import type { PlaceSummary } from "@/features/places/types/place"

export interface PendingImage {
  id: string
  file: File
  previewUrl: string
}

export function SelectedPlaceChip({
  place,
  onClear,
}: Readonly<{ place: PlaceSummary; onClear: () => void }>) {
  return (
    <div className="mt-3 flex items-center gap-2.5 rounded-control border border-primary/30 bg-primary/8 px-3 py-2 text-sm">
      <MapPinIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate font-semibold">{place.name}</span>
      <Badge variant="outline" className="h-6 shrink-0 text-xs">
        {categoryLabel(place.category)}
      </Badge>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Bỏ gắn địa điểm"
        onClick={onClear}
      >
        <XIcon />
      </Button>
    </div>
  )
}

export function ComposerImageList({
  images,
  onRemove,
}: Readonly<{ images: PendingImage[]; onRemove: (id: string) => void }>) {
  if (images.length === 0) return null

  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {images.map((image, index) => (
        <li key={image.id} className="relative">
          <SafeImage
            src={image.previewUrl}
            alt={`Ảnh sẽ đính kèm ${index + 1}`}
            className="size-20 rounded-control border border-border"
          />
          <Button
            type="button"
            variant="secondary"
            size="icon-sm"
            aria-label={`Xoá ảnh ${index + 1}`}
            className="absolute -top-1.5 -right-1.5 size-6 rounded-full shadow"
            onClick={() => onRemove(image.id)}
          >
            <XIcon />
          </Button>
        </li>
      ))}
    </ul>
  )
}

export function PlaceSuggestionList({
  suggestions,
  onSelect,
}: Readonly<{
  suggestions: { place: PlaceSummary; reason: string }[]
  onSelect: (place: PlaceSummary) => void
}>) {
  return (
    <div className="mt-3 rounded-control border border-dashed border-border bg-muted/50 p-3">
      <SectionHeading icon={<MapPinIcon className="size-3.5 text-primary" aria-hidden="true" />}>
        Gợi ý địa điểm từ nội dung
      </SectionHeading>
      <ItemGroup className="mt-2 gap-1">
        {suggestions.map(({ place, reason }) => (
          <Item
            key={place.id}
            variant="default"
            render={
              <button
                type="button"
                onClick={() => {
                  onSelect(place)
                }}
              />
            }
            className="group gap-2 rounded-control px-2 py-1.5 text-left hover:bg-accent/40"
          >
            <ItemMedia variant="icon">
              <MapPinIcon className="size-3.5 text-primary" aria-hidden="true" />
            </ItemMedia>
            <ItemContent className="gap-0">
              <ItemTitle className="line-clamp-none font-semibold">{place.name}</ItemTitle>
              <ItemDescription className="line-clamp-none">{reason}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <CheckIcon
                className="size-3.5 shrink-0 opacity-0 group-hover:opacity-100"
                aria-hidden="true"
              />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </div>
  )
}
