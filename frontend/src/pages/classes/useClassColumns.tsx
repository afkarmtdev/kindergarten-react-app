import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { ClassRoom } from '@/types'
import { CLASS_STATUS } from './classStatus'

/** Column definitions for the Classes table. Sort keys match the backend whitelist. */
export function useClassColumns(canEdit: boolean): Column<ClassRoom>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<ClassRoom>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    return [
      {
        id: 'name',
        header: t('colClass'),
        sortKey: 'name',
        hideable: false,
        csv: (c) => c.name,
        cell: (c) =>
          canEdit ? (
            <Link
              to={`/admin/classes/${c.id}/edit`}
              className="font-extrabold text-gray-900 dark:text-white hover:text-ink-peach transition-colors"
            >
              {c.name}
            </Link>
          ) : (
            <span className="font-extrabold text-gray-900 dark:text-white">{c.name}</span>
          ),
      },
      {
        id: 'year',
        header: t('academicYear'),
        sortKey: 'academic_year',
        csv: (c) => c.academic_year,
        cell: (c) => <span className={muted}>{c.academic_year}</span>,
      },
      {
        id: 'level',
        header: t('classLevel'),
        sortKey: 'level',
        csv: (c) => c.level ?? '',
        cell: (c) =>
          c.level ? (
            <span className="inline-flex h-6 items-center px-2.5 rounded-full bg-wash-sky text-ink-sky text-[11px] font-extrabold">
              {t('classLevelYears', { n: c.level })}
            </span>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
      {
        id: 'teacher',
        header: t('teacher'),
        sortKey: 'teacher_name',
        csv: (c) => c.teacher_name,
        cell: (c) => (
          <span className="font-bold text-gray-800 dark:text-gray-100">{c.teacher_name}</span>
        ),
      },
      {
        id: 'seats',
        header: t('colSeats'),
        csv: (c) => c.student_count ?? 0,
        cell: (c, { compact }) => {
          const count = c.student_count ?? 0
          const pct = Math.min(Math.round((count / c.capacity) * 100), 100)
          const full = count >= c.capacity
          return (
            <div className="w-32">
              <p
                className={`text-xs font-bold tabular-nums ${
                  full ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'
                }`}
              >
                {t('classSeatsOf', { n: count, cap: c.capacity })}
              </p>
              {!compact && (
                <div className="mt-1 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className={`h-1.5 rounded-full ${full ? 'bg-red-400' : 'bg-kinder-green'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </div>
          )
        },
      },
      {
        id: 'capacity',
        header: t('capacityLabel'),
        sortKey: 'capacity',
        align: 'right',
        defaultHidden: true,
        csv: (c) => c.capacity,
        cell: (c) => <span className={muted}>{c.capacity}</span>,
      },
      {
        id: 'status',
        header: t('status'),
        sortKey: 'status',
        csv: (c) => c.status,
        cell: (c) => (
          <StatusChip tone={CLASS_STATUS[c.status].tone}>
            {t(CLASS_STATUS[c.status].label)}
          </StatusChip>
        ),
      },
      {
        id: 'created',
        header: t('classCreated'),
        sortKey: 'created_at',
        align: 'right',
        defaultHidden: true,
        csv: (c) => c.created_at?.slice(0, 10),
        cell: (c) => <span className={muted}>{formatShortDate(c.created_at, lang)}</span>,
      },
    ]
  }, [t, lang, canEdit])
}
