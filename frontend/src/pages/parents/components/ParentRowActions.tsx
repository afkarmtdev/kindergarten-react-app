import { Link } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import type { Parent } from '@/types'

interface ParentRowActionsProps {
  parent: Parent
  canEdit: boolean
  /** Omitted when the role may not delete parents */
  onDelete?: (parent: Parent) => void
}

export function ParentRowActions({ parent, canEdit, onDelete }: ParentRowActionsProps) {
  const t = useT()
  return (
    <>
      {canEdit && (
        <Link
          to={`/admin/parents/${parent.id}/edit`}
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
          onClick={() => onDelete(parent)}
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
