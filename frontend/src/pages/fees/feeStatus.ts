import type { ChipTone } from '@/components/ui/data-table/StatusChip'
import type { TranslationKey } from '@/lib/translations'
import type { FeeRecord, FeeStatus, FeeType } from '@/types'

export const FEE_STATUSES: FeeStatus[] = ['unpaid', 'partial', 'paid', 'waived']

export const FEE_STATUS: Record<FeeStatus, { label: TranslationKey; tone: ChipTone }> = {
  unpaid: { label: 'feeStatusUnpaid', tone: 'red' },
  partial: { label: 'feeStatusPartial', tone: 'butter' },
  paid: { label: 'feeStatusPaid', tone: 'mint' },
  waived: { label: 'feeStatusWaived', tone: 'gray' },
}

export const FEE_TYPES: FeeType[] = ['tuition', 'activity', 'uniform', 'registration', 'other']

/** Label and wash pill classes per fee type */
export const FEE_TYPE: Record<FeeType, { label: TranslationKey; pill: string }> = {
  tuition: { label: 'feeTypeTuition', pill: 'bg-wash-sky text-ink-sky' },
  activity: { label: 'feeTypeActivity', pill: 'bg-wash-lavender text-ink-lavender' },
  uniform: { label: 'feeTypeUniform', pill: 'bg-wash-blush text-ink-blush' },
  registration: { label: 'feeTypeRegistration', pill: 'bg-wash-peach text-ink-peach' },
  other: {
    label: 'feeTypeOther',
    pill: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
  },
}

/** What is still to pay: owed less discount less paid, never below zero. */
export function feeBalance(r: Pick<FeeRecord, 'amount_owed' | 'amount_paid' | 'discount_amount'>) {
  return Math.max(0, Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid))
}

/** Money is still due on the record. */
export function isFeeDue(r: Pick<FeeRecord, 'status'>) {
  return r.status === 'unpaid' || r.status === 'partial'
}

/** Due, and past its due date. `today` is YYYY-MM-DD in local time. */
export function isFeeOverdue(r: Pick<FeeRecord, 'status' | 'due_date'>, today: string) {
  return isFeeDue(r) && !!r.due_date && r.due_date < today
}
