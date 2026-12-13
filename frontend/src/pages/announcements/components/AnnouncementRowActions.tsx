import { Link } from 'react-router-dom'
import { Pencil, Pin, PinOff, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { Announcement } from '@/types'

interface AnnouncementRowActionsProps {
  announcement: Announcement
  canEdit: boolean
  /** Omitted when the role may not edit. In the table the pin is its own column */
  onTogglePin?: (announcement: Announcement) => void
  /** Omitted when the role may not delete announcements */
  onDelete?: (announcement: Announcement) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function AnnouncementRowActions({
  announcement,
  canEdit,
  onTogglePin,
  onDelete,
  variant,
}: AnnouncementRowActionsProps) {
  const t = useT()
  const editTo = `/admin/announcements/${announcement.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onTogglePin) {
      items.push(
        announcement.is_pinned
          ? {
              icon: PinOff,
              label: t('announcementUnpin'),
              onClick: () => onTogglePin(announcement),
            }
          : { icon: Pin, label: t('announcementPin'), onClick: () => onTogglePin(announcement) }
      )
    }
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(announcement),
        danger: true,
      })
    }
    return <RowMenu items={items} />
  }

  return (
    <>
      {canEdit && (
        <Link
          to={editTo}
          title={t('tableEdit')}
          aria-label={t('tableEdit')}
          className={rowActionButton}
        >
          <Pencil size={16} />
        </Link>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(announcement)}
          title={t('tableDelete')}
          aria-label={t('tableDelete')}
          className={rowDeleteButton}
        >
          <Trash2 size={16} />
        </button>
      )}
    </>
  )
}
