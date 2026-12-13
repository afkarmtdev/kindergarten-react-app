import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import type { Column } from '@/components/ui/data-table/types'
import type { JobPosting, JobPostingStatus } from '@/types'
import { formatPay, JOB_TYPE, POSTING_STATUS, POSTING_STATUSES } from './postingMeta'

interface Options {
  canEdit: boolean
  /** Omitted when the role may not edit postings: the status shows as a plain chip */
  onStatusChange?: (posting: JobPosting, status: JobPostingStatus) => void
}

/** Column definitions for the Careers table. Sort keys match the backend whitelist. */
export function useCareersColumns({ canEdit, onStatusChange }: Options): Column<JobPosting>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<JobPosting>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    const title = 'font-extrabold text-gray-900 dark:text-white'
    const statusOptions = POSTING_STATUSES.map((s) => ({
      value: s,
      label: t(POSTING_STATUS[s].label),
      tone: POSTING_STATUS[s].tone,
    }))
    return [
      {
        id: 'posting',
        header: t('careersPosting'),
        sortKey: 'title',
        hideable: false,
        width: 'max-w-sm',
        csv: (p) => p.title,
        cell: (p) => (
          <div className="min-w-0">
            {canEdit ? (
              <Link
                to={`/admin/careers/${p.id}/edit`}
                className={`${title} block truncate hover:text-ink-peach transition-colors`}
              >
                {p.title}
              </Link>
            ) : (
              <span className={`${title} block truncate`}>{p.title}</span>
            )}
            {p.department && (
              <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                {p.department}
              </span>
            )}
          </div>
        ),
      },
      {
        id: 'department',
        header: t('department'),
        sortKey: 'department',
        defaultHidden: true,
        csv: (p) => p.department ?? '',
        cell: (p) => <span className={muted}>{p.department || '-'}</span>,
      },
      {
        id: 'type',
        header: t('jobType'),
        sortKey: 'type',
        csv: (p) => p.type,
        cell: (p) => (
          <StatusChip tone={JOB_TYPE[p.type].tone}>{t(JOB_TYPE[p.type].label)}</StatusChip>
        ),
      },
      {
        id: 'status',
        header: t('status'),
        sortKey: 'status',
        csv: (p) => p.status,
        cell: (p) =>
          onStatusChange ? (
            <StatusSelect
              label={`${t('status')}: ${p.title}`}
              value={p.status}
              options={statusOptions}
              onChange={(value) => {
                const next = POSTING_STATUSES.find((s) => s === value)
                if (next && next !== p.status) onStatusChange(p, next)
              }}
            />
          ) : (
            <StatusChip tone={POSTING_STATUS[p.status].tone}>
              {t(POSTING_STATUS[p.status].label)}
            </StatusChip>
          ),
      },
      {
        id: 'pay',
        header: t('careersPay'),
        sortKey: 'salary_min',
        align: 'right',
        csv: (p) => formatPay(p.salary_min, p.salary_max),
        cell: (p) => {
          const pay = formatPay(p.salary_min, p.salary_max)
          return pay ? (
            <span className={muted}>{pay}</span>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">{t('careersPayNotShown')}</span>
          )
        },
      },
      {
        id: 'order',
        header: t('careersOrderShort'),
        sortKey: 'display_order',
        align: 'right',
        csv: (p) => p.display_order,
        cell: (p) => <span className={muted}>{p.display_order}</span>,
      },
      {
        id: 'posted',
        header: t('careersPosted'),
        sortKey: 'created_at',
        align: 'right',
        csv: (p) => p.created_at?.slice(0, 10),
        cell: (p) => <span className={muted}>{formatShortDate(p.created_at, lang)}</span>,
      },
      {
        id: 'description',
        header: t('jobDescription'),
        defaultHidden: true,
        wrap: true,
        width: 'max-w-xs',
        csv: (p) => p.description,
        cell: (p) => (
          <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={p.description}>
            {p.description}
          </span>
        ),
      },
      {
        id: 'requirements',
        header: t('requirements'),
        defaultHidden: true,
        wrap: true,
        width: 'max-w-xs',
        csv: (p) => p.requirements ?? '',
        cell: (p) =>
          p.requirements ? (
            <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={p.requirements}>
              {p.requirements}
            </span>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
    ]
  }, [t, lang, canEdit, onStatusChange])
}
