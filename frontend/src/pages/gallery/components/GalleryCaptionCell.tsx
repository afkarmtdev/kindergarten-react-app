import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import type { GalleryItem } from '@/types'
import { GalleryThumb } from './GalleryThumb'

interface GalleryCaptionCellProps {
  item: GalleryItem
  /** Opens the photo full size */
  onOpen: () => void
  /** Makes the caption a link, e.g. to the entry page */
  to?: string
  compact?: boolean
}

/**
 * Table cell: thumbnail (opens the lightbox) beside the caption (opens the entry page).
 * Two separate targets, so neither sits inside the other.
 */
export function GalleryCaptionCell({ item, onOpen, to, compact = false }: GalleryCaptionCellProps) {
  const t = useT()
  const text = item.caption || t('galleryNoCaption')
  const captionClass = `line-clamp-2 ${
    item.caption
      ? 'font-extrabold text-gray-900 dark:text-gray-100'
      : 'italic text-gray-400 dark:text-gray-500'
  }`

  return (
    <div className="flex items-center gap-3 min-w-0">
      <GalleryThumb
        photoUrl={item.photo_url}
        onOpen={onOpen}
        size={compact ? 'compact' : 'table'}
      />
      {to ? (
        <Link to={to} className={`${captionClass} hover:text-ink-peach transition-colors`}>
          {text}
        </Link>
      ) : (
        <span className={captionClass}>{text}</span>
      )}
    </div>
  )
}
