import { Link } from 'react-router-dom'
import { DoorClosed, Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import type { ClassRoom } from '@/types'

interface ClassRowActionsProps {
  classroom: ClassRoom
  canEdit: boolean
  /** Close one open class mid-year. Omitted when the role may not edit classes */
  onClose?: (classroom: ClassRoom) => void
  /** Omitted when the role may not delete classes */
  onDelete?: (classroom: ClassRoom) => void
}

export function ClassRowActions({ classroom, canEdit, onClose, onDelete }: ClassRowActionsProps) {
  const t = useT()
  const open = classroom.status === 'active'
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
          to={`/admin/classes/${classroom.id}/edit`}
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
