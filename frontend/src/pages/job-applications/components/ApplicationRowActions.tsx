import { Link } from 'react-router-dom'
import { FileText, Mail, MessageCircle, Pencil, Phone, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import { whatsappLink } from '@/pages/inquiries/inquiryStatus'
import type { JobApplication } from '@/types'

interface ApplicationRowActionsProps {
  application: JobApplication
  /** Signed link to the resume, when there is one and it has loaded */
  resumeLink?: string
  canEdit: boolean
  /** Omitted when the role may not delete applications */
  onDelete?: (application: JobApplication) => void
  /** table: icon buttons. menu: one "more" menu with Call, WhatsApp and the resume too, for phones */
  variant: 'table' | 'menu'
}

export function ApplicationRowActions({
  application: a,
  resumeLink,
  canEdit,
  onDelete,
  variant,
}: ApplicationRowActionsProps) {
  const t = useT()
  const editTo = `/admin/careers/applications/${a.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (resumeLink) {
      items.push({
        icon: FileText,
        label: t('appsOpenResume'),
        onClick: () => window.open(resumeLink, '_blank', 'noopener'),
      })
    }
    items.push(
      { icon: Mail, label: t('emailAddress'), onClick: () => window.open(`mailto:${a.email}`) },
      { icon: Phone, label: t('inquiryCall'), onClick: () => window.open(`tel:${a.phone}`) },
      {
        icon: MessageCircle,
        label: 'WhatsApp',
        onClick: () => window.open(whatsappLink(a.phone), '_blank', 'noopener'),
      }
    )
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(a),
        danger: true,
      })
    }
    return <RowMenu items={items} />
  }

  return (
    <>
      <a
        href={`mailto:${a.email}`}
        title={t('emailAddress')}
        aria-label={`${t('emailAddress')}: ${a.applicant_name}`}
        className={rowActionButton}
      >
        <Mail size={16} />
      </a>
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
          onClick={() => onDelete(a)}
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
