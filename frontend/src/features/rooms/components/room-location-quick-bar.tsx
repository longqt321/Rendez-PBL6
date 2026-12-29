import { ChevronDownIcon, LocateFixedIcon, MapPinIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia } from "@/components/ui/item"
import type { CityLandmark } from "@rendez/schema"
import type { RoomMember } from "../types/room"

interface RoomLocationQuickBarProps {
  readonly meMember: RoomMember | undefined
  readonly isLocating: boolean
  readonly landmarks: readonly CityLandmark[]
  readonly onUseDeviceLocation: () => void
  readonly onSetPresetLocation: (input: { lat: number; lng: number; label: string }) => void
}

export function RoomLocationQuickBar({
  meMember,
  isLocating,
  landmarks,
  onUseDeviceLocation,
  onSetPresetLocation,
}: RoomLocationQuickBarProps) {
  return (
    <Item variant="muted" size="sm" className="mb-3 flex-wrap">
      <ItemMedia variant="icon">
        <MapPinIcon className="text-primary" aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemDescription className="truncate text-xs">
          {meMember?.lat != null ? (
            <>
              Vị trí của bạn:{" "}
              <strong className="text-foreground">
                {meMember.locationLabel ?? "Đã chia sẻ toạ độ"}
              </strong>
            </>
          ) : (
            "Đặt vị trí để tính khoảng cách công bằng cho nhóm"
          )}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="flex-wrap">
        <Button
          type="button"
          size="xs"
          variant="secondary"
          disabled={isLocating}
          onClick={onUseDeviceLocation}
        >
          <LocateFixedIcon className="size-3.5" aria-hidden="true" />
          GPS hiện tại
        </Button>

        {landmarks.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" size="xs" variant="outline">
                  Chọn địa danh
                  <ChevronDownIcon className="size-3" aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="max-h-72 w-56 overflow-y-auto">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Địa danh Đà Nẵng</DropdownMenuLabel>
                {landmarks.slice(0, 12).map((lm) => (
                  <DropdownMenuItem
                    key={lm.id}
                    onClick={() =>
                      onSetPresetLocation({ lat: lm.lat, lng: lm.lng, label: lm.name })
                    }
                  >
                    {lm.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </ItemActions>
    </Item>
  )
}
