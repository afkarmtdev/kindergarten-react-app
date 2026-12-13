import { Link } from 'react-router-dom'
import {
  AlertCircle,
  BookOpen,
  FileText,
  HandCoins,
  Paperclip,
  Pencil,
  Receipt,
  ScrollText,
  Trash2,
} from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { FeeRecord } from '@/types'
import { isFeeDue, isFeeOverdue } from '../feeStatus'

export interface FeeRowHandlers {
  /** Omitted when the role may not edit fees */
  onPay?: (record: FeeRecord) => void
  /** Omitted when the role may not delete fees */
  onDelete?: (record: FeeRecord) => void
  onReceipt: (record: FeeRecord) => void
  onInvoice: (record: FeeRecord) => void
  onOverdue: (record: FeeRecord) => void
  onEnrolment: (record: FeeRecord) => void
  onProof: (record: FeeRecord) => void
}

interface FeeRowActionsProps extends FeeRowHandlers {
  record: FeeRecord
  canEdit: boolean
  /** table: Pay and Edit as icons, the rest in the menu. menu: everything in the menu (phones) */
  variant: 'table' | 'menu'
}

/** Actions for one fee record. Which documents are offered depends on the record's state. */
export function FeeRowActions({
  record,
  canEdit,
  variant,
  onPay,
  onDelete,
  onReceipt,
  onInvoice,
  onOverdue,
  onEnrolment,
  onProof,
}: FeeRowActionsProps) {
  const t = useT()
  const due = isFeeDue(record)
  const editTo = `/admin/fees/${record.id}/edit`
  const payable = due && onPay

  const items: RowMenuItem[] = []
  if (variant === 'menu') {
    if (payable) {
      items.push({ icon: HandCoins, label: t('recordPayment'), onClick: () => onPay(record) })
    }
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
  }
  if (record.receipt_number) {
    items.push({ icon: Receipt, label: t('printReceipt'), onClick: () => onReceipt(record) })
  }
  if (due) {
    items.push({ icon: FileText, label: t('feeInvoiceTitle'), onClick: () => onInvoice(record) })
  }
  if (isFeeOverdue(record, new Date().toLocaleDateString('en-CA'))) {
    items.push({
      icon: AlertCircle,
      label: t('overdueNoticeTitle'),
      onClick: () => onOverdue(record),
    })
  }
  if (record.type === 'registration' && record.status === 'paid') {
    items.push({
      icon: BookOpen,
      label: t('enrollmentLetterTitle'),
      onClick: () => onEnrolment(record),
    })
  }
  if (record.payment_proof_url) {
    items.push({ icon: Paperclip, label: t('feeViewProof'), onClick: () => onProof(record) })
  }
  items.push({
    icon: ScrollText,
    label: t('viewStatement'),
    to: `/admin/fees/statement/${record.student_id}`,
  })
  // Only a record with no money against it can go
  if (record.status === 'unpaid' && onDelete) {
    items.push({
      icon: Trash2,
      label: t('tableDelete'),
      onClick: () => onDelete(record),
      danger: true,
    })
  }

  return (
    <>
      {variant === 'table' && payable && (
        <button
          type="button"
          onClick={() => onPay(record)}
          title={t('recordPayment')}
          aria-label={t('recordPayment')}
          className={rowActionButton}
        >
          <HandCoins size={16} />
        </button>
      )}
      {variant === 'table' && canEdit && (
        <Link
          to={editTo}
          title={t('tableEdit')}
          aria-label={t('tableEdit')}
          className={rowActionButton}
        >
          <Pencil size={16} />
        </Link>
      )}
      <RowMenu items={items} />
    </>
  )
}
