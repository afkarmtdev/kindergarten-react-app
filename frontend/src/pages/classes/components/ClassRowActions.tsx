import { Link } from 'react-router-dom'
import { DoorClosed, Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { ClassRoom } from '@/types'

interface ClassRowActionsProps {
  classroom: ClassRoom
  canEdit: boolean
  /** Close one open class mid-year. Omitted when the role may not edit classes */
  onClose?: (classroom: ClassRoom) => void
  /** Omitted when the role may not delete classes */
  onDelete?: (classroom: ClassRoom) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

/** Close class and Delete apply to open batches only: a closed batch is history */
export function ClassRowActions({
  classroom,
  canEdit,
  onClose,
  onDelete,
  variant,
}: ClassRowActionsProps) {
  const t = useT()
  const open = classroom.status === 'active'
  const editTo = `/admin/classes/${classroom.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onClose && open) {
      items.push({ icon: DoorClosed, label: t('graduateClass'), onClick: () => onClose(classroom) })
    }
    if (onDelete && open) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(classroom),
        danger: true,
      })
    }
    return items.length ? <RowMenu items={items} /> : null
  }

  return (
    <>
      {onClose && open && (
        <button
          type="button"
          onClick={() => onClose(classroom)}
          title={t('graduateClass')}
          aria-label={t('graduateClass')}
          className={rowActionButton}
        >
          <DoorClosed size={16} />
        </button>
      )}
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
      {onDelete && open && (
        <button
          type="button"
          onClick={() => onDelete(classroom)}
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
