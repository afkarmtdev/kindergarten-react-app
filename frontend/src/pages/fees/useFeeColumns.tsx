import { useMemo } from 'react'
import { Paperclip } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { FeeRecord } from '@/types'
import { formatRM } from './constants'
import { FEE_STATUS, FEE_TYPE, feeBalance, isFeeOverdue } from './feeStatus'

/** Column definitions for the Fees table. Sort keys match the backend whitelist. */
export function useFeeColumns(onViewProof: (record: FeeRecord) => void): Column<FeeRecord>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<FeeRecord>[]>(() => {
    const today = new Date().toLocaleDateString('en-CA')
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    const money = 'font-bold tabular-nums text-gray-900 dark:text-gray-100'
    const dash = <span className="text-gray-400 dark:text-gray-500">-</span>
    return [
      {
        id: 'student',
        header: t('feeStudent'),
        hideable: false,
        csv: (r) => r.students?.full_name ?? '',
        cell: (r, { compact }) => (
          <AvatarCell
            name={r.students?.full_name ?? '-'}
            photoUrl={r.students?.photo_url}
            to={`/admin/fees/statement/${r.student_id}`}
            compact={compact}
            subtitle={r.students?.class_name ?? undefined}
          />
        ),
      },
      {
        id: 'class',
        header: t('feeClass'),
        defaultHidden: true,
        csv: (r) => r.students?.class_name ?? '',
        cell: (r) => <span className={muted}>{r.students?.class_name ?? '-'}</span>,
      },
      {
        id: 'parent',
        header: t('parent'),
        defaultHidden: true,
        csv: (r) => r.students?.parent_name ?? '',
        cell: (r) => <span className={muted}>{r.students?.parent_name ?? '-'}</span>,
      },
      {
        id: 'type',
        header: t('feeType'),
        sortKey: 'type',
        csv: (r) => r.type,
        cell: (r) => (
          <span
            className={`inline-flex h-6 items-center px-2.5 rounded-full text-[11px] font-extrabold ${FEE_TYPE[r.type].pill}`}
          >
            {t(FEE_TYPE[r.type].label)}
          </span>
        ),
      },
      {
        id: 'description',
        header: t('feeDesc'),
        sortKey: 'description',
        width: 'max-w-[220px]',
        csv: (r) => r.description,
        cell: (r) => (
          <span className="block truncate text-gray-700 dark:text-gray-300" title={r.description}>
            {r.description}
          </span>
        ),
      },
      {
        id: 'due',
        header: t('feeDueDate'),
        sortKey: 'due_date',
        csv: (r) => r.due_date ?? '',
        cell: (r) =>
          r.due_date ? (
            <span
              className={
                isFeeOverdue(r, today)
                  ? 'font-extrabold tabular-nums text-red-600 dark:text-red-400'
                  : muted
              }
              title={isFeeOverdue(r, today) ? t('overdueCount') : undefined}
            >
              {formatShortDate(r.due_date, lang)}
            </span>
          ) : (
            dash
          ),
      },
      {
        id: 'owed',
        header: t('feeOwed'),
        sortKey: 'amount_owed',
        align: 'right',
        csv: (r) => Number(r.amount_owed).toFixed(2),
        cell: (r) => <span className={money}>{formatRM(r.amount_owed)}</span>,
      },
      {
        id: 'discount',
        header: t('feeDiscount'),
        sortKey: 'discount_amount',
        align: 'right',
        defaultHidden: true,
        csv: (r) => Number(r.discount_amount).toFixed(2),
        cell: (r) =>
          Number(r.discount_amount) > 0 ? (
            <span className={muted} title={r.discount_reason}>
              {formatRM(r.discount_amount)}
            </span>
          ) : (
            dash
          ),
      },
      {
        id: 'paid',
        header: t('feePaid'),
        sortKey: 'amount_paid',
        align: 'right',
        csv: (r) => Number(r.amount_paid).toFixed(2),
        cell: (r) =>
          Number(r.amount_paid) > 0 ? (
            <span className="font-bold tabular-nums text-ink-mint">{formatRM(r.amount_paid)}</span>
          ) : (
            dash
          ),
      },
      {
        id: 'balance',
        header: t('feeBalance'),
        align: 'right',
        csv: (r) => feeBalance(r).toFixed(2),
        cell: (r) =>
          feeBalance(r) > 0 ? <span className={money}>{formatRM(feeBalance(r))}</span> : dash,
      },
      {
        id: 'status',
        header: t('feeStatus'),
        sortKey: 'status',
        csv: (r) => r.status,
        cell: (r) => (
          <span className="inline-flex items-center gap-1.5">
            <StatusChip tone={FEE_STATUS[r.status].tone}>
              {t(FEE_STATUS[r.status].label)}
            </StatusChip>
            {r.payment_proof_url && (
              <button
                type="button"
                onClick={() => onViewProof(r)}
                title={t('feeViewProof')}
                aria-label={t('feeViewProof')}
                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-ink-sky hover:bg-wash-sky transition-colors"
              >
                <Paperclip size={14} />
              </button>
            )}
          </span>
        ),
      },
      {
        id: 'receipt',
        header: t('feeReceiptNo'),
        sortKey: 'receipt_number',
        defaultHidden: true,
        csv: (r) => r.receipt_number ?? '',
        cell: (r) => <span className={muted}>{r.receipt_number ?? '-'}</span>,
      },
    ]
  }, [t, lang, onViewProof])
}
