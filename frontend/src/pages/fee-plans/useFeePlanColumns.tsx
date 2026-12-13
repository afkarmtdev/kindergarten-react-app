import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import type { Column } from '@/components/ui/data-table/types'
import { formatRM } from '@/pages/fees/constants'
import { FEE_TYPE } from '@/pages/fees/feeStatus'
import type { FeePlan } from '@/types'

/** Column definitions for the Fee plans table. Sort keys match the backend whitelist. */
export function useFeePlanColumns(canEdit: boolean): Column<FeePlan>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<FeePlan>[]>(() => {
    const name = 'font-extrabold text-gray-900 dark:text-white'
    return [
      {
        id: 'name',
        header: t('feePlanName'),
        sortKey: 'name',
        hideable: false,
        csv: (p) => p.name,
        cell: (p) =>
          canEdit ? (
            <Link
              to={`/admin/fee-plans/${p.id}/edit`}
              className={`${name} hover:text-ink-peach transition-colors`}
            >
              {p.name}
            </Link>
          ) : (
            <span className={name}>{p.name}</span>
          ),
      },
      {
        id: 'type',
        header: t('feeType'),
        sortKey: 'type',
        csv: (p) => p.type,
        cell: (p) => (
          <span
            className={`inline-flex h-6 items-center px-2.5 rounded-full text-[11px] font-extrabold ${FEE_TYPE[p.type].pill}`}
          >
            {t(FEE_TYPE[p.type].label)}
          </span>
        ),
      },
      {
        id: 'amount',
        header: t('feeAmount'),
        sortKey: 'amount',
        align: 'right',
        csv: (p) => Number(p.amount).toFixed(2),
        cell: (p) => (
          <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100">
            {formatRM(p.amount)}
          </span>
        ),
      },
      {
        id: 'description',
        header: t('feeDesc'),
        wrap: true,
        width: 'max-w-sm',
        csv: (p) => p.description ?? '',
        cell: (p) =>
          p.description ? (
            <span className="line-clamp-2 text-gray-600 dark:text-gray-300">{p.description}</span>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
      {
        id: 'created',
        header: t('entryCreated'),
        sortKey: 'created_at',
        align: 'right',
        csv: (p) => p.created_at?.slice(0, 10),
        cell: (p) => (
          <span className="text-gray-700 dark:text-gray-300 tabular-nums">
            {formatShortDate(p.created_at, lang)}
          </span>
        ),
      },
    ]
  }, [t, lang, canEdit])
}
