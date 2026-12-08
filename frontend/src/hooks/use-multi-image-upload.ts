import { useCallback, useState } from "react"
import { useDropzone } from "react-dropzone"
import { toast } from "sonner"
import { requestMediaUpload, uploadMediaFile, type MediaFolder } from "@/lib/media-upload"

interface UseMultiImageUploadOptions {
  folder: MediaFolder
  maxFiles: number
  disabled?: boolean
  onUploaded: (urls: string[]) => Promise<void> | void
  limitReachedMessage?: string
  errorMessage?: string
}

export function useMultiImageUpload({
  folder,
  maxFiles,
  disabled = false,
  onUploaded,
  limitReachedMessage,
  errorMessage = "Không tải ảnh lên được, thử lại nhé",
}: UseMultiImageUploadOptions) {
  const [uploading, setUploading] = useState(false)

  const handleDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (maxFiles <= 0) {
        if (limitReachedMessage) toast.info(limitReachedMessage)
        return
      }
      const files = acceptedFiles.slice(0, maxFiles)
      if (files.length === 0) return

      setUploading(true)
      try {
        const urls: string[] = []
        for (const file of files) {
          const ticket = await requestMediaUpload(folder, file.type || "image/jpeg")
          const url = await uploadMediaFile(file, ticket)
          urls.push(url)
        }
        await onUploaded(urls)
      } catch {
        toast.error(errorMessage)
      } finally {
        setUploading(false)
      }
    },
    [folder, maxFiles, onUploaded, limitReachedMessage, errorMessage],
  )

  const dropzone = useDropzone({
    accept: { "image/*": [] },
    multiple: true,
    maxFiles: Math.max(1, maxFiles),
    noClick: true,
    noKeyboard: true,
    disabled: disabled || uploading || maxFiles <= 0,
    onDrop: (files) => {
      void handleDrop(files)
    },
  })

  return {
    uploading,
    ...dropzone,
  }
}
