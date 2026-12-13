import { Link } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import type { Role } from '@/types'

interface RoleRowActionsProps {
  role: Role
  onDelete: (role: Role) => void
}

/** Edit always; Delete only for a custom role nobody is on */
export function RoleRowActions({ role, onDelete }: RoleRowActionsProps) {
  const t = useT()
  return (
    <>
      <Link
        to={`/admin/permissions/roles/${role.id}/edit`}
        title={t('tableEdit')}
        aria-label={t('tableEdit')}
        className={rowActionButton}
      >
        <Pencil size={16} />
      </Link>
      {!role.is_system && role.staff_count === 0 && (
        <button
          type="button"
          onClick={() => onDelete(role)}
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
