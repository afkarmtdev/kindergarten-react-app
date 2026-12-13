import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { ArtWallItem } from '@/types'
import { ArtworkThumb } from './ArtworkThumb'

interface ArtworkMobileRowProps {
  item: ArtWallItem
  canEdit: boolean
  /** Opens the artwork full size */
  onOpen: () => void
}

/**
 * Stacked Art wall row for phones: the thumbnail opens the artwork full size; the caption,
 * artist and date, order and Hidden chip beside it link to the entry page. Show/hide and
 * delete are in the row menu.
 */
export function ArtworkMobileRow({ item, canEdit, onOpen }: ArtworkMobileRowProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const byline = [
    item.student_name,
    item.artwork_date ? formatShortDate(item.artwork_date, lang) : null,
  ].filter(Boolean)

  const body = (
    <>
      <p
        className={`text-sm line-clamp-2 ${
          item.caption
            ? 'font-extrabold text-gray-900 dark:text-gray-100'
            : 'italic text-gray-400 dark:text-gray-500'
        }`}
      >
        {item.caption || t('artNoCaption')}
      </p>
      {byline.length > 0 && (
        <p className="text-xs text-gray-600 dark:text-gray-300 truncate">{byline.join(', ')}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!item.is_visible && <StatusChip tone="gray">{t('visibilityHidden')}</StatusChip>}
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          {t('artOrderShort')} {item.display_order}
        </span>
      </div>
    </>
  )

  return (
    <div className="flex items-start gap-3 py-0.5">
      <ArtworkThumb photoUrl={item.photo_url} onOpen={onOpen} size="list" />
      {canEdit ? (
        <Link to={`/admin/art-wall/${item.id}/edit`} className="block min-w-0 flex-1 space-y-1">
          {body}
        </Link>
      ) : (
        <div className="min-w-0 flex-1 space-y-1">{body}</div>
      )}
    </div>
  )
}
