import { useState } from "react"
import { PencilIcon, PlusIcon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PlaceCard } from "@/features/places/components/place-card"
import { PlaceCardSkeleton } from "@/features/places/components/place-card-skeleton"
import { usePlace } from "@/features/places/hooks/use-place"
import type { Place } from "@/features/places/types/place"
import { useUpdateCollectionPlaceNote } from "../hooks/use-collection"
import { useSetCollectionPlace } from "../hooks/use-collections"

interface CollectionPlaceItemProps {
  readonly placeId: string
  readonly initialPlace?: Place
  readonly canRemove: boolean
  readonly collectionId: string
}

export function CollectionPlaceItem({
  placeId,
  initialPlace,
  canRemove,
  collectionId,
}: CollectionPlaceItemProps) {
  const { data: fetchedPlace, isPending } = usePlace(placeId, {
    enabled: !initialPlace,
  })
  const place = initialPlace ?? fetchedPlace
  const setPlace = useSetCollectionPlace()
  const updateNoteMutation = useUpdateCollectionPlaceNote(collectionId)

  const [editingNote, setEditingNote] = useState(false)
  const [noteDraft, setNoteDraft] = useState(place?.note ?? "")

  if (!initialPlace && isPending) {
    return <PlaceCardSkeleton imageHeight={200} />
  }
  if (!place) return null

  function handleRemove() {
    setPlace.mutate(
      { id: collectionId, placeId, member: false },
      {
        onSuccess: () => toast.success(`Đã bỏ “${place?.name}” khỏi bộ sưu tập`),
        onError: () => toast.error("Không bỏ được, thử lại nhé"),
      },
    )
  }

  function handleSaveNote() {
    updateNoteMutation.mutate(
      { placeId, note: noteDraft.trim() || null },
      {
        onSuccess: () => {
          setEditingNote(false)
        },
      },
    )
  }

  const currentNote = place.note

  return (
    <div className="relative flex h-full flex-col">
      <div className="relative">
        <PlaceCard
          place={place}
          actionSlot={
            canRemove ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-9 bg-background/95 backdrop-blur"
                      aria-label={`Bỏ ${place.name} khỏi bộ sưu tập`}
                      disabled={setPlace.isPending}
                      onClick={handleRemove}
                    />
                  }
                >
                  {setPlace.isPending ? (
                    <Spinner aria-label="Đang bỏ địa điểm" />
                  ) : (
                    <XIcon className="size-4" />
                  )}
                </TooltipTrigger>
                <TooltipContent>Bỏ khỏi bộ sưu tập</TooltipContent>
              </Tooltip>
            ) : undefined
          }
        />
      </div>

      {currentNote ? (
        <div className="mt-2 rounded-control border border-border/60 bg-muted/40 p-2.5 text-xs text-muted-foreground">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">Ghi chú Food Tour:</span>
            {canRemove ? (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => {
                  setNoteDraft(currentNote)
                  setEditingNote((prev) => !prev)
                }}
                aria-label="Sửa ghi chú"
              >
                <PencilIcon className="size-3" />
              </Button>
            ) : null}
          </div>
          <p className="mt-1 leading-relaxed whitespace-pre-line">{currentNote}</p>
        </div>
      ) : canRemove && !editingNote ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1.5 h-6 justify-start px-1 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => {
            setNoteDraft("")
            setEditingNote(true)
          }}
        >
          <PlusIcon className="mr-1 size-3" />
          Thêm ghi chú food tour
        </Button>
      ) : null}

      {editingNote ? (
        <div className="mt-2 space-y-1.5 rounded-control border border-border bg-card p-2">
          <Input
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="VD: Món nên thử, ghé lúc 15h, gửi xe đối diện..."
            className="h-8 text-xs"
          />
          <div className="flex justify-end gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs"
              onClick={() => setEditingNote(false)}
            >
              Huỷ
            </Button>
            <Button
              size="sm"
              className="h-6 text-xs"
              onClick={handleSaveNote}
              disabled={updateNoteMutation.isPending}
            >
              {updateNoteMutation.isPending ? <Spinner aria-label="Đang lưu" /> : null}
              Lưu
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
