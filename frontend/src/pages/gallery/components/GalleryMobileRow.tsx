import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { GalleryItem } from '@/types'
import { GalleryThumb } from './GalleryThumb'

interface GalleryMobileRowProps {
  item: GalleryItem
  canEdit: boolean
  /** Opens the photo full size */
  onOpen: () => void
}

/**
 * Stacked Gallery row for phones: the thumbnail opens the photo full size; the caption,
 * order and Hidden chip beside it link to the entry page. Show/hide and delete are in the
 * row menu.
 */
export function GalleryMobileRow({ item, canEdit, onOpen }: GalleryMobileRowProps) {
  const t = useT()
  const body = (
    <>
      <p
        className={`text-sm line-clamp-2 ${
          item.caption
            ? 'font-extrabold text-gray-900 dark:text-gray-100'
            : 'italic text-gray-400 dark:text-gray-500'
        }`}
      >
        {item.caption || t('galleryNoCaption')}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {!item.is_visible && <StatusChip tone="gray">{t('visibilityHidden')}</StatusChip>}
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          {t('galleryOrderShort')} {item.display_order}
        </span>
      </div>
    </>
  )

  return (
    <div className="flex items-start gap-3 py-0.5">
      <GalleryThumb photoUrl={item.photo_url} onOpen={onOpen} size="list" />
      {canEdit ? (
        <Link to={`/admin/gallery/${item.id}/edit`} className="block min-w-0 flex-1 space-y-1.5">
          {body}
        </Link>
      ) : (
        <div className="min-w-0 flex-1 space-y-1.5">{body}</div>
      )}
    </div>
  )
}
