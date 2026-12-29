import { useCallback, useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react"
import { useDropzone, type Accept } from "react-dropzone"
import { ImagePlusIcon } from "lucide-react"
import { toast } from "sonner"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { usePlaceSuggestions } from "@/features/places/hooks/use-place-suggestions"
import type { PlaceSummary } from "@/features/places/types/place"
import { useMe } from "@/features/profile/hooks/use-me"
import { useDebounce } from "@uidotdev/usehooks"
import {
  IMAGE_CONTENT_TYPES,
  MAX_CAPTION_LENGTH,
  MAX_POST_IMAGES,
  PLACE_SUGGESTION_MIN_CHARS,
} from "@/lib/constants"
import { formatNumber } from "@/lib/format"
import { isMediaUnavailableError, requestMediaUpload, uploadMediaFile } from "@/lib/media-upload"
import { useCreatePost } from "../hooks/use-create-post"
import {
  ComposerImageList,
  PlaceSuggestionList,
  SelectedPlaceChip,
  type PendingImage,
} from "./post-composer-attachments"
import { PostComposerPlacePicker } from "./post-composer-place-picker"

interface PostComposerProps {
  onCreated?: () => void
}

export function PostComposer({ onCreated }: PostComposerProps) {
  const { data: me } = useMe()
  const [caption, setCaption] = useState("")
  const [selectedPlace, setSelectedPlace] = useState<PlaceSummary | null>(null)
  const [images, setImages] = useState<PendingImage[]>([])
  const [uploading, setUploading] = useState(false)
  const [mediaUnavailable, setMediaUnavailable] = useState(false)

  const captionId = useId()
  const fileInputId = useId()
  const imageSeq = useRef(0)
  const submittingRef = useRef(false)

  const debouncedCaption = useDebounce(caption, 450)
  const { data: suggestions = [], isFetching } = usePlaceSuggestions(debouncedCaption)

  const createPost = useCreatePost()

  const revokeAllPreviews = useEffectEvent(() => {
    for (const image of images) URL.revokeObjectURL(image.previewUrl)
  })
  useEffect(() => () => revokeAllPreviews(), [])

  function removeImage(id: string) {
    const target = images.find((image) => image.id === id)
    if (target) URL.revokeObjectURL(target.previewUrl)
    setImages((current) => current.filter((image) => image.id !== id))
  }

  function clearImages() {
    for (const image of images) URL.revokeObjectURL(image.previewUrl)
    setImages([])
  }

  const handleDropFiles = useCallback(
    (acceptedFiles: File[]) => {
      const files = acceptedFiles.filter((file) =>
        (IMAGE_CONTENT_TYPES as readonly string[]).includes(file.type),
      )
      if (files.length === 0) return

      const accepted = files.slice(0, MAX_POST_IMAGES - images.length)
      if (accepted.length === 0) {
        toast.error(`Tối đa ${MAX_POST_IMAGES} ảnh mỗi bài đăng`)
        return
      }
      if (accepted.length < files.length) {
        toast.error(`Tối đa ${MAX_POST_IMAGES} ảnh mỗi bài đăng`)
      }

      const added: PendingImage[] = accepted.map((file) => {
        imageSeq.current += 1
        return {
          id: `img-${imageSeq.current}`,
          file,
          previewUrl: URL.createObjectURL(file),
        }
      })

      setImages((current) => [...current, ...added])
    },
    [images.length],
  )

  const imageAccept = useMemo<Accept>(
    () => Object.fromEntries(IMAGE_CONTENT_TYPES.map((type) => [type, []])),
    [],
  )

  const { getInputProps, open: openImagePicker } = useDropzone({
    accept: imageAccept,
    multiple: true,
    noClick: true,
    noKeyboard: true,
    disabled: images.length >= MAX_POST_IMAGES || uploading || mediaUnavailable,
    onDropAccepted: handleDropFiles,
  })

  const canSubmit = caption.trim().length >= 3 && !createPost.isPending && !uploading
  const showAutoSuggestions =
    !selectedPlace && caption.trim().length >= PLACE_SUGGESTION_MIN_CHARS && suggestions.length > 0

  async function uploadImages(): Promise<string[] | null> {
    if (images.length === 0) return []
    setUploading(true)
    try {
      const urls: string[] = []
      for (const image of images) {
        const ticket = await requestMediaUpload("posts", image.file.type)
        urls.push(await uploadMediaFile(image.file, ticket))
      }
      return urls
    } catch (error) {
      if (isMediaUnavailableError(error)) {
        setMediaUnavailable(true)
        toast.error("Tính năng ảnh chưa được cấu hình")
      } else {
        toast.error(error instanceof Error ? error.message : "Không tải được ảnh. Thử lại nhé.")
      }
      return null
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (submittingRef.current || !canSubmit) return
    submittingRef.current = true
    try {
      const uploaded = await uploadImages()
      if (uploaded === null) return

      await createPost.mutateAsync({
        caption: caption.trim(),
        placeId: selectedPlace?.id ?? null,
        ...(uploaded.length > 0 ? { images: uploaded } : {}),
      })

      setCaption("")
      setSelectedPlace(null)
      clearImages()
      onCreated?.()
    } catch {
      toast.error("Không đăng được bài. Thử lại nhé.")
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <Card className="border-border/80 py-0 shadow-(--shadow-soft)">
      <CardContent className="p-4 sm:p-5">
        <form
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
        >
          <div className="flex items-start gap-3">
            {me ? (
              <Avatar size="default" className="mt-1 hidden sm:flex">
                {me.avatarUrl ? <AvatarImage src={me.avatarUrl} alt={me.name} /> : null}
                <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
                  {me.initials}
                </AvatarFallback>
              </Avatar>
            ) : null}

            <div className="min-w-0 flex-1">
              <Field className="gap-0">
                <FieldLabel htmlFor={captionId} className="sr-only">
                  Nội dung bài đăng
                </FieldLabel>
                <Textarea
                  id={captionId}
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  maxLength={MAX_CAPTION_LENGTH}
                  placeholder="Viết bài..."
                  className="min-h-24 resize-none border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0"
                />
              </Field>

              {selectedPlace ? (
                <SelectedPlaceChip place={selectedPlace} onClear={() => setSelectedPlace(null)} />
              ) : null}

              <ComposerImageList images={images} onRemove={removeImage} />

              {showAutoSuggestions ? (
                <PlaceSuggestionList suggestions={suggestions} onSelect={setSelectedPlace} />
              ) : null}

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                <PostComposerPlacePicker
                  suggestionsCount={selectedPlace ? 0 : suggestions.length}
                  suggestionsFetching={isFetching}
                  onSelectPlace={setSelectedPlace}
                />

                {mediaUnavailable ? (
                  <span className="text-xs text-muted-foreground">Tính năng ảnh chưa cấu hình</span>
                ) : (
                  <>
                    <input
                      {...getInputProps({
                        id: fileInputId,
                        "aria-label": "Chọn ảnh đính kèm",
                      })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-11 sm:min-h-0"
                      disabled={images.length >= MAX_POST_IMAGES || uploading}
                      onClick={openImagePicker}
                    >
                      {uploading ? <Spinner aria-label="Đang tải ảnh lên" /> : <ImagePlusIcon />}
                      Thêm ảnh
                      {images.length > 0 ? (
                        <Badge variant="secondary" className="ml-1">
                          {images.length}/{MAX_POST_IMAGES}
                        </Badge>
                      ) : null}
                    </Button>
                  </>
                )}

                <span className="ml-auto hidden text-xs text-muted-foreground tabular-nums sm:inline">
                  {formatNumber(caption.trim().length)}/{formatNumber(MAX_CAPTION_LENGTH)}
                </span>

                <Button type="submit" size="sm" className="ml-auto sm:ml-0" disabled={!canSubmit}>
                  {createPost.isPending || uploading ? (
                    <Spinner aria-label="Đang đăng bài" />
                  ) : null}
                  Đăng bài
                </Button>
              </div>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
