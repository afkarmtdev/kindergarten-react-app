import { useState } from 'react'
import { ImageOff, ZoomIn } from 'lucide-react'
import { useT } from '@/hooks/useT'

const SIZES = {
  compact: { box: 'w-12 h-9 rounded-lg', icon: 14 },
  table: { box: 'w-16 h-12 rounded-xl', icon: 16 },
  list: { box: 'w-[72px] h-[54px] rounded-xl', icon: 18 },
}

interface GalleryThumbProps {
  photoUrl: string
  /** Opens the photo full size */
  onOpen: () => void
  size?: keyof typeof SIZES
}

/**
 * The photo as a 4:3 thumbnail, the frame it was cropped to. A button: it opens the lightbox.
 * A photo that no longer loads shows a lavender tile instead, with nothing to open.
 */
export function GalleryThumb({ photoUrl, onOpen, size = 'table' }: GalleryThumbProps) {
  const t = useT()
  const [broken, setBroken] = useState(false)
  const { box, icon } = SIZES[size]

  if (broken) {
    return (
      <span
        className={`${box} shrink-0 flex items-center justify-center bg-wash-lavender text-ink-lavender`}
      >
        <ImageOff size={icon} />
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('viewPhoto')}
      title={t('viewPhoto')}
      className={`group/thumb relative ${box} shrink-0 overflow-hidden bg-gray-100 dark:bg-gray-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-kinder-orange/40`}
    >
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className="w-full h-full object-cover transition-transform duration-200 group-hover/thumb:scale-110"
      />
      <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover/thumb:opacity-100 group-focus-visible/thumb:opacity-100 transition-opacity">
        <ZoomIn size={icon} className="text-white" />
      </span>
    </button>
  )
}
