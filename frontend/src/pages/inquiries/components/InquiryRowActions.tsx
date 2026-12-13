import { Link } from 'react-router-dom'
import { MessageCircle, Pencil, Phone, Trash2, UserPlus, UserRound } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { Inquiry } from '@/types'
import { whatsappLink } from '../inquiryStatus'

interface InquiryRowActionsProps {
  inquiry: Inquiry
  canEdit: boolean
  /** May start Enrol a child from the enquiry (students create and enquiries edit) */
  canEnrol: boolean
  /** May open the student an enrolled enquiry became */
  canViewStudent: boolean
  /** Omitted when the role may not delete enquiries */
  onDelete?: (inquiry: Inquiry) => void
  /** table: icon buttons. menu: one "more" menu with Call and WhatsApp too, for phones */
  variant: 'table' | 'menu'
}

export function InquiryRowActions({
  inquiry,
  canEdit,
  canEnrol,
  canViewStudent,
  onDelete,
  variant,
}: InquiryRowActionsProps) {
  const t = useT()
  const editTo = `/admin/inquiries/${inquiry.id}/edit`
  // An enrolled enquiry links to its student; any other can start the enrolment
  const student = inquiry.student_id && canViewStudent ? inquiry.student_id : null
  const enrolTo =
    !inquiry.student_id && canEnrol ? `/admin/students/enrol?inquiry=${inquiry.id}` : null

  if (variant === 'menu') {
    const items: RowMenuItem[] = [
      { icon: Phone, label: t('inquiryCall'), onClick: () => window.open(`tel:${inquiry.phone}`) },
      {
        icon: MessageCircle,
        label: 'WhatsApp',
        onClick: () => window.open(whatsappLink(inquiry.phone), '_blank', 'noopener'),
      },
    ]
    if (enrolTo) items.push({ icon: UserPlus, label: t('enrolThisChild'), to: enrolTo })
    if (student)
      items.push({
        icon: UserRound,
        label: t('enrolOpenProfile'),
        to: `/admin/students/${student}`,
      })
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
      {enrolTo && (
        <Link
          to={enrolTo}
          title={t('enrolThisChild')}
          aria-label={t('enrolThisChild')}
          className={rowActionButton}
        >
          <UserPlus size={16} />
        </Link>
      )}
      {student && (
        <Link
          to={`/admin/students/${student}`}
          title={t('enrolOpenProfile')}
          aria-label={t('enrolOpenProfile')}
          className={rowActionButton}
        >
          <UserRound size={16} />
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
