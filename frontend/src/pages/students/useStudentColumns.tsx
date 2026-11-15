import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { ageInYears, formatShortDate, isBirthdayToday } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { ClassLabel } from '@/components/ui/data-table/ClassLabel'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { Student } from '@/types'
import { STUDENT_STATUS } from './studentStatus'

/** Column definitions for the Students table. Sort keys match the backend whitelist. */
export function useStudentColumns(): Column<Student>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<Student>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    return [
      {
        id: 'name',
        header: t('colStudent'),
        sortKey: 'full_name',
        hideable: false,
        csv: (s) => s.full_name,
        cell: (s, { compact }) => {
          const age = ageInYears(s.date_of_birth)
          return (
            <AvatarCell
              name={s.full_name}
              photoUrl={s.photo_url}
              to={`/admin/students/${s.id}`}
              compact={compact}
              subtitle={
                <>
                  {age !== null && `${t('yearsShort', { n: age })}, `}
                  {s.gender === 'male' ? t('boy') : t('girl')}
                  {isBirthdayToday(s.date_of_birth) && (
                    <span className="ml-1.5 font-extrabold text-ink-butter">
                      {t('birthdayToday')}
                    </span>
                  )}
                </>
              }
            />
          )
        },
      },
      {
        id: 'class',
        header: t('class'),
        csv: (s) => s.class_name ?? '',
        cell: (s) => <ClassLabel name={s.class_name} />,
      },
      {
        id: 'dob',
        header: t('dateOfBirth'),
        sortKey: 'date_of_birth',
        csv: (s) => s.date_of_birth,
        cell: (s) => <span className={muted}>{formatShortDate(s.date_of_birth, lang)}</span>,
      },
      {
        id: 'gender',
        header: t('gender'),
        sortKey: 'gender',
        defaultHidden: true,
        csv: (s) => s.gender,
        cell: (s) => (
          <span className="text-gray-700 dark:text-gray-300">
            {s.gender === 'male' ? t('boy') : t('girl')}
          </span>
        ),
      },
      {
        id: 'parent',
        header: t('parent'),
        csv: (s) => s.parent?.full_name ?? '',
        cell: (s, { compact }) =>
          s.parent ? (
            <div className="min-w-0">
              <p className="font-bold text-gray-800 dark:text-gray-100 truncate">
                {s.parent.full_name}
              </p>
              {!compact && s.parent.email && (
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {s.parent.email}
                </p>
              )}
            </div>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
      {
        id: 'email',
        header: t('parentEmail'),
        defaultHidden: true,
        csv: (s) => s.parent?.email ?? '',
        cell: (s) => (
          <span className="text-gray-700 dark:text-gray-300">{s.parent?.email ?? '-'}</span>
        ),
      },
      {
        id: 'phone',
        header: t('parentPhone'),
        csv: (s) => s.parent?.phone ?? '',
        cell: (s) => <span className={muted}>{s.parent?.phone ?? '-'}</span>,
      },
      {
        id: 'status',
        header: t('status'),
        sortKey: 'status',
        csv: (s) => s.status,
        cell: (s) => (
          <StatusChip tone={STUDENT_STATUS[s.status].tone}>
            {t(STUDENT_STATUS[s.status].label)}
          </StatusChip>
        ),
      },
      {
        id: 'enrolled',
        header: t('enrolled'),
        sortKey: 'created_at',
        align: 'right',
        csv: (s) => s.created_at?.slice(0, 10),
        cell: (s) => <span className={muted}>{formatShortDate(s.created_at, lang)}</span>,
      },
    ]
  }, [t, lang])
}
