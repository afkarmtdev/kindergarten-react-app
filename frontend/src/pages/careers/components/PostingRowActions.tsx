import { Link } from 'react-router-dom'
import { Pencil, Trash2, Users } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { JobPosting } from '@/types'

interface PostingRowActionsProps {
  posting: JobPosting
  canEdit: boolean
  /** Omitted when the role may not delete postings */
  onDelete?: (posting: JobPosting) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function PostingRowActions({ posting, canEdit, onDelete, variant }: PostingRowActionsProps) {
  const t = useT()
  const editTo = `/admin/careers/${posting.id}/edit`
  const applicationsTo = `/admin/careers/applications?posting_id=${posting.id}`

  if (variant === 'menu') {
    const items: RowMenuItem[] = [
      { icon: Users, label: t('careersApplications'), to: applicationsTo },
    ]
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(posting),
        danger: true,
      })
    }
    return <RowMenu items={items} />
  }

  return (
    <>
      <Link
        to={applicationsTo}
        title={t('careersApplications')}
        aria-label={t('careersApplications')}
        className={rowActionButton}
      >
        <Users size={16} />
      </Link>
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
          onClick={() => onDelete(posting)}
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
