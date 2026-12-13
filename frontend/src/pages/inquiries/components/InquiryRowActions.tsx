import { Link } from 'react-router-dom'
import { MessageCircle, Pencil, Phone, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { Inquiry } from '@/types'
import { whatsappLink } from '../inquiryStatus'

interface InquiryRowActionsProps {
  inquiry: Inquiry
  canEdit: boolean
  /** Omitted when the role may not delete enquiries */
  onDelete?: (inquiry: Inquiry) => void
  /** table: icon buttons. menu: one "more" menu with Call and WhatsApp too, for phones */
  variant: 'table' | 'menu'
}

export function InquiryRowActions({ inquiry, canEdit, onDelete, variant }: InquiryRowActionsProps) {
  const t = useT()
  const editTo = `/admin/inquiries/${inquiry.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = [
      { icon: Phone, label: t('inquiryCall'), onClick: () => window.open(`tel:${inquiry.phone}`) },
      {
        icon: MessageCircle,
        label: 'WhatsApp',
        onClick: () => window.open(whatsappLink(inquiry.phone), '_blank', 'noopener'),
      },
    ]
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(inquiry),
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
          onClick={() => onDelete(inquiry)}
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
