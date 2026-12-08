import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Item, ItemGroup } from "@/components/ui/item"
import { cn } from "@/lib/utils"
import { useReorderCollectionPlaces } from "../hooks/use-collections"

interface SortableItemWrapperProps {
  readonly id: string
  readonly enabled: boolean
  readonly index: number
  readonly total: number
  readonly onMove: (fromIndex: number, toIndex: number) => void
  readonly children: React.ReactNode
}

function SortableItemWrapper({
  id,
  enabled,
  index,
  total,
  onMove,
  children,
}: SortableItemWrapperProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !enabled,
  })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <Item
      ref={setNodeRef}
      style={style}
      role="listitem"
      className={cn(
        "relative flex h-full flex-col gap-1.5 border-0 p-0 [&>*]:w-full",
        isDragging && "z-20 opacity-85 shadow-lg",
      )}
    >
      {enabled ? (
        <div className="flex items-center justify-between gap-1 rounded-control border border-border/70 bg-muted/60 px-2 py-1">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="cursor-grab gap-1 px-1.5 text-xs text-muted-foreground active:cursor-grabbing"
            aria-label="Kéo để sắp xếp thứ tự địa điểm"
            {...attributes}
            {...listeners}
          >
            <GripVerticalIcon className="size-3.5" aria-hidden="true" />
            <span>#{index + 1}</span>
          </Button>
          {/* Thao tác 1 chạm thay thế kéo-thả (WCAG 2.2 SC 2.5.7 Dragging Movements) */}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={index === 0}
              onClick={() => onMove(index, index - 1)}
              aria-label={`Di chuyển địa điểm vị trí ${index + 1} lên trước`}
            >
              <ChevronUpIcon className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={index >= total - 1}
              onClick={() => onMove(index, index + 1)}
              aria-label={`Di chuyển địa điểm vị trí ${index + 1} xuống sau`}
            >
              <ChevronDownIcon className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
      {children}
    </Item>
  )
}

interface SortableCollectionPlacesProps {
  readonly collectionId: string
  readonly placeIds: string[]
  readonly canReorder: boolean
  readonly renderItem: (placeId: string) => React.ReactNode
}

export function SortableCollectionPlaces({
  collectionId,
  placeIds,
  canReorder,
  renderItem,
}: SortableCollectionPlacesProps) {
  const reorder = useReorderCollectionPlaces(collectionId)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function commitMove(oldIndex: number, newIndex: number) {
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return
    if (newIndex < 0 || newIndex >= placeIds.length) return

    const nextOrder = arrayMove(placeIds, oldIndex, newIndex)
    reorder.mutate(nextOrder, {
      onError: () => toast.error("Không lưu được thứ tự mới, thử lại nhé"),
    })
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = placeIds.indexOf(String(active.id))
    const newIndex = placeIds.indexOf(String(over.id))
    commitMove(oldIndex, newIndex)
  }

  const sortableEnabled = canReorder && placeIds.length > 1

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={placeIds} strategy={rectSortingStrategy}>
        <ItemGroup className="mt-6 grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {placeIds.map((placeId, index) => (
            <SortableItemWrapper
              key={placeId}
              id={placeId}
              enabled={sortableEnabled}
              index={index}
              total={placeIds.length}
              onMove={commitMove}
            >
              {renderItem(placeId)}
            </SortableItemWrapper>
          ))}
        </ItemGroup>
      </SortableContext>
    </DndContext>
  )
}
