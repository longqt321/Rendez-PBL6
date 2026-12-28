import Lightbox from "yet-another-react-lightbox"
import Zoom from "yet-another-react-lightbox/plugins/zoom"
import "yet-another-react-lightbox/styles.css"

interface ImageLightboxProps {
  readonly images: string[]
  readonly index: number
  readonly open: boolean
  readonly onClose: () => void
  readonly altPrefix?: string
}

export function ImageLightbox({
  images,
  index,
  open,
  onClose,
  altPrefix = "Ảnh phóng to",
}: ImageLightboxProps) {
  if (images.length === 0) return null

  return (
    <Lightbox
      open={open}
      close={onClose}
      index={index}
      slides={images.map((src, idx) => ({
        src,
        alt: `${altPrefix} ${idx + 1}`,
      }))}
      labels={{
        Previous: "Ảnh trước",
        Next: "Ảnh sau",
        Close: "Đóng",
        Slide: "Ảnh",
        Carousel: "Bộ ảnh",
        Lightbox: "Xem ảnh",
        "Photo gallery": "Thư viện ảnh",
        "{index} of {total}": "Ảnh {index}/{total}",
      }}
      carousel={{ finite: images.length <= 1 }}
      plugins={[Zoom]}
      zoom={{ maxZoomPixelRatio: 3, doubleTapDelay: 250 }}
      render={{
        buttonPrev: images.length <= 1 ? () => null : undefined,
        buttonNext: images.length <= 1 ? () => null : undefined,
      }}
    />
  )
}
