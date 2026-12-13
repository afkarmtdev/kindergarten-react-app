import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import type { ArtWallItem } from '@/types'
import { ArtworkThumb } from './ArtworkThumb'

interface ArtworkCaptionCellProps {
  item: ArtWallItem
  /** Opens the artwork full size */
  onOpen: () => void
  /** Makes the caption a link, e.g. to the entry page */
  to?: string
  compact?: boolean
}

/**
 * Table cell: square thumbnail (opens the lightbox) beside the caption (opens the entry
 * page). Two separate targets, so neither sits inside the other.
 */
export function ArtworkCaptionCell({ item, onOpen, to, compact = false }: ArtworkCaptionCellProps) {
  const t = useT()
  const text = item.caption || t('artNoCaption')
  const captionClass = `line-clamp-2 ${
    item.caption
      ? 'font-extrabold text-gray-900 dark:text-gray-100'
      : 'italic text-gray-400 dark:text-gray-500'
  }`

  return (
    <div className="flex items-center gap-3 min-w-0">
      <ArtworkThumb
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
