import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { FeeRecord } from '@/types'
import { formatRM } from '../constants'
import { FEE_STATUS, FEE_TYPE, feeBalance, isFeeOverdue } from '../feeStatus'

/** Stacked Fees row for phones: student, then what the fee is, then amount, due date and status */
export function FeeMobileRow({ record: r, canEdit }: { record: FeeRecord; canEdit: boolean }) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const overdue = isFeeOverdue(r, new Date().toLocaleDateString('en-CA'))
  const balance = feeBalance(r)

  const body = (
    <div className="space-y-1">
      <AvatarCell
        name={r.students?.full_name ?? '-'}
        photoUrl={r.students?.photo_url}
        size="list"
      />
      <div className="pl-[52px] text-xs text-gray-500 dark:text-gray-400 space-y-1">
        <p className="truncate">
          <span className="font-bold text-gray-700 dark:text-gray-200">
            {t(FEE_TYPE[r.type].label)}
          </span>
          {r.description && `, ${r.description}`}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-extrabold tabular-nums text-gray-900 dark:text-gray-100">
            {formatRM(balance > 0 ? balance : r.amount_owed)}
          </span>
          <StatusChip tone={FEE_STATUS[r.status].tone}>{t(FEE_STATUS[r.status].label)}</StatusChip>
        </div>
        <p className="truncate tabular-nums">
          {r.due_date && (
            <span className={overdue ? 'font-extrabold text-red-600 dark:text-red-400' : ''}>
              {t('feeDueDate')}: {formatShortDate(r.due_date, lang)}
            </span>
          )}
          {r.due_date && r.students?.class_name && ', '}
          {r.students?.class_name}
        </p>
      </div>
    </div>
  )

  return canEdit ? (
    <Link to={`/admin/fees/${r.id}/edit`} className="block">
      {body}
    </Link>
  ) : (
    body
  )
}
