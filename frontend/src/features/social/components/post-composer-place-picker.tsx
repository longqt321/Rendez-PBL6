import { useState } from "react"
import { useDebounce } from "@uidotdev/usehooks"
import { MapPinIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { useDiscoverPlaces } from "@/features/places/hooks/use-discover-places"
import type { PlaceSummary } from "@/features/places/types/place"

interface PostComposerPlacePickerProps {
  readonly suggestionsCount: number
  readonly suggestionsFetching: boolean
  readonly onSelectPlace: (place: PlaceSummary) => void
}

export function PostComposerPlacePicker({
  suggestionsCount,
  suggestionsFetching,
  onSelectPlace,
}: PostComposerPlacePickerProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [placeQuery, setPlaceQuery] = useState("")
  const debouncedPlaceQuery = useDebounce(placeQuery, 250)
  const placeLookup = useDiscoverPlaces(
    { category: "all", district: "all", query: debouncedPlaceQuery, sort: "rating" },
    { enabled: pickerOpen },
  )
  const searchedPlaces = placeLookup.data?.pages[0]?.items ?? []

  return (
    <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
      <PopoverTrigger render={<Button type="button" variant="ghost" size="sm" />}>
        {suggestionsFetching ? (
          <Spinner aria-label="Đang tìm gợi ý địa điểm" />
        ) : (
          <MapPinIcon className="text-primary" />
        )}
        Gắn địa điểm
        {suggestionsCount > 0 ? (
          <Badge variant="secondary" className="ml-1">
            {suggestionsCount}
          </Badge>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command shouldFilter={false}>
          <CommandInput
            value={placeQuery}
            onValueChange={setPlaceQuery}
            placeholder="Tìm tên quán tại Đà Nẵng…"
          />
          <CommandList>
            {placeLookup.isFetching ? (
              <div className="flex items-center justify-center py-6 text-xs text-muted-foreground">
                <Spinner className="mr-2 size-4" aria-label="Đang tìm địa điểm" />
                Đang tìm quán…
              </div>
            ) : searchedPlaces.length === 0 ? (
              <CommandEmpty>Không tìm thấy địa điểm nào.</CommandEmpty>
            ) : (
              <CommandGroup heading="Địa điểm tại Đà Nẵng">
                {searchedPlaces.slice(0, 8).map((place) => (
                  <CommandItem
                    key={place.id}
                    value={place.id}
                    onSelect={() => {
                      onSelectPlace({
                        id: place.id,
                        name: place.name,
                        address: place.address,
                        category: place.category,
                        isPublished: place.publishedAt !== null,
                      })
                      setPickerOpen(false)
                    }}
                  >
                    <MapPinIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{place.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{place.address}</p>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
