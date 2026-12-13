import { Link } from 'react-router-dom'
import { Pencil, Trash2, User } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { Incident } from '@/types'

interface IncidentRowActionsProps {
  incident: Incident
  canEdit: boolean
  /** Offer the link to the student's profile (needs students view) */
  canViewStudent: boolean
  /** Omitted when the role may not delete incidents */
  onDelete?: (incident: Incident) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function IncidentRowActions({
  incident,
  canEdit,
  canViewStudent,
  onDelete,
  variant,
}: IncidentRowActionsProps) {
  const t = useT()
  const editTo = `/admin/incidents/${incident.id}/edit`
  const profileTo = `/admin/students/${incident.student_id}`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (canViewStudent) items.push({ icon: User, label: t('viewProfile'), to: profileTo })
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(incident),
        danger: true,
      })
    }
    return <RowMenu items={items} />
  }

  return (
    <>
      {canViewStudent && (
        <Link
          to={profileTo}
          title={t('viewProfile')}
          aria-label={t('viewProfile')}
          className={rowActionButton}
        >
          <User size={16} />
        </Link>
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
      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(incident)}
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
