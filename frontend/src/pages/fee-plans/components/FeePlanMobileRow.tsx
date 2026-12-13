import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { formatRM } from '@/pages/fees/constants'
import { FEE_TYPE } from '@/pages/fees/feeStatus'
import type { FeePlan } from '@/types'

/** Stacked Fee plans row for phones: name and amount, then type and description */
export function FeePlanMobileRow({ plan: p, canEdit }: { plan: FeePlan; canEdit: boolean }) {
  const t = useT()
  const body = (
    <div className="space-y-1.5 py-0.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-extrabold text-gray-900 dark:text-white truncate">{p.name}</p>
        <p className="shrink-0 font-extrabold tabular-nums text-gray-900 dark:text-gray-100">
          {formatRM(p.amount)}
        </p>
      </div>
      <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span
          className={`shrink-0 inline-flex h-5 items-center px-2 rounded-full text-[11px] font-extrabold ${FEE_TYPE[p.type].pill}`}
        >
          {t(FEE_TYPE[p.type].label)}
        </span>
        {p.description && <p className="line-clamp-2 pt-0.5">{p.description}</p>}
      </div>
    </div>
  )

  return canEdit ? (
    <Link to={`/admin/fee-plans/${p.id}/edit`} className="block">
      {body}
    </Link>
  ) : (
    body
  )
}
