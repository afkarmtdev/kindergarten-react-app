import { useQuery } from '@tanstack/react-query'
import { School } from 'lucide-react'
import { studentsApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { StatusChip, type ChipTone } from '@/components/ui/data-table/StatusChip'
import type { TranslationKey } from '@/lib/translations'
import type { EnrolmentOutcome } from '@/types'

const OUTCOME: Record<EnrolmentOutcome, { tone: ChipTone; label: TranslationKey }> = {
  promoted: { tone: 'sky', label: 'outcomePromoted' },
  transferred: { tone: 'butter', label: 'outcomeTransferred' },
  graduated: { tone: 'lavender', label: 'outcomeGraduated' },
  withdrawn: { tone: 'gray', label: 'outcomeWithdrawn' },
}

const day = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/** Every class batch the student has been in, newest first. */
export function ClassHistoryCard({ studentId }: { studentId: string }) {
  const t = useT()
  const { data, isLoading, isError } = useQuery({
    queryKey: ['student', studentId, 'enrolments'],
    queryFn: () => studentsApi.getEnrolments(studentId),
  })
  const rows = data?.data ?? []

  // Nothing to show is not worth a card: a student who was never placed, or a failed read
  if (isError || (!isLoading && rows.length === 0)) return null

  return (
    <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 border-2 border-gray-200 dark:border-gray-800 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 bg-wash-sky text-ink-sky rounded-2xl flex items-center justify-center shrink-0">
          <School size={16} />
        </div>
        <h2 className="font-fun font-bold text-gray-900 dark:text-gray-100">{t('classHistory')}</h2>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <div className="h-10 rounded-xl animate-shimmer" />
          <div className="h-10 rounded-xl animate-shimmer" />
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {rows.map((row) => {
            const outcome = row.outcome ? OUTCOME[row.outcome] : null
            return (
              <li
                key={row.id}
                className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                    {row.class_name ?? '-'}
                    {row.academic_year && (
                      <span className="ml-1.5 font-semibold text-gray-500 dark:text-gray-400">
                        ({row.academic_year})
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                    {day(row.started_on)}
                    {' - '}
                    {row.ended_on ? day(row.ended_on) : t('enrolmentNow')}
                  </p>
                </div>
                {row.ended_on === null ? (
                  <StatusChip tone="mint">{t('enrolmentNow')}</StatusChip>
                ) : (
                  outcome && <StatusChip tone={outcome.tone}>{t(outcome.label)}</StatusChip>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
