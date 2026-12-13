import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { FileText, MessageCircle } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import type { Column } from '@/components/ui/data-table/types'
import { whatsappLink } from '@/pages/inquiries/inquiryStatus'
import type { ApplicationStatus, JobApplication } from '@/types'
import { APPLICATION_STATUS, APPLICATION_STATUSES } from './applicationStatus'

interface Options {
  canEdit: boolean
  /** Omitted when the role may not edit careers: the status shows as a plain chip */
  onStatusChange?: (application: JobApplication, status: ApplicationStatus) => void
  /** Signed resume links by stored path, from useResumeLinks */
  resumeLinks: Record<string, string>
}

/** Column definitions for the Applications table. Sort keys match the backend whitelist. */
export function useApplicationColumns({
  canEdit,
  onStatusChange,
  resumeLinks,
}: Options): Column<JobApplication>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<JobApplication>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    const name = 'font-extrabold text-gray-900 dark:text-white'
    const statusOptions = APPLICATION_STATUSES.map((s) => ({
      value: s,
      label: t(APPLICATION_STATUS[s].label),
      tone: APPLICATION_STATUS[s].tone,
    }))
    return [
      {
        id: 'applicant',
        header: t('appsApplicant'),
        sortKey: 'applicant_name',
        hideable: false,
        csv: (a) => a.applicant_name,
        cell: (a) => (
          <div className="min-w-0">
            {canEdit ? (
              <Link
                to={`/admin/careers/applications/${a.id}/edit`}
                className={`${name} block truncate hover:text-ink-peach transition-colors`}
              >
                {a.applicant_name}
              </Link>
            ) : (
              <span className={`${name} block truncate`}>{a.applicant_name}</span>
            )}
            <a
              href={`mailto:${a.email}`}
              className="block truncate text-xs text-gray-500 dark:text-gray-400 hover:text-ink-peach transition-colors"
            >
              {a.email}
            </a>
          </div>
        ),
      },
      {
        id: 'email',
        header: t('emailAddress'),
        sortKey: 'email',
        defaultHidden: true,
        csv: (a) => a.email,
        cell: (a) => <span className={muted}>{a.email}</span>,
      },
      {
        id: 'posting',
        header: t('careersPosting'),
        csv: (a) => a.posting_title ?? '',
        cell: (a) =>
          a.posting_title ? (
            canEdit ? (
              <Link
                to={`/admin/careers/${a.posting_id}/edit`}
                className="font-bold text-gray-800 dark:text-gray-100 hover:text-ink-peach transition-colors"
              >
                {a.posting_title}
              </Link>
            ) : (
              <span className="font-bold text-gray-800 dark:text-gray-100">{a.posting_title}</span>
            )
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
      {
        id: 'phone',
        header: t('phoneNumber'),
        csv: (a) => a.phone,
        cell: (a) => (
          <span className="inline-flex items-center gap-1.5">
            <a
              href={`tel:${a.phone}`}
              className={`${muted} hover:text-ink-peach transition-colors`}
            >
              {a.phone}
            </a>
            <a
              href={whatsappLink(a.phone)}
              target="_blank"
              rel="noopener noreferrer"
              title="WhatsApp"
              aria-label={`WhatsApp ${a.applicant_name}`}
              className="w-6 h-6 rounded-md inline-flex items-center justify-center text-ink-mint hover:bg-wash-mint transition-colors"
            >
              <MessageCircle size={14} />
            </a>
          </span>
        ),
      },
      {
        id: 'status',
        header: t('status'),
        sortKey: 'status',
        csv: (a) => a.status,
        cell: (a) =>
          onStatusChange ? (
            <StatusSelect
              label={`${t('status')}: ${a.applicant_name}`}
              value={a.status}
              options={statusOptions}
              onChange={(value) => {
                const next = APPLICATION_STATUSES.find((s) => s === value)
                if (next && next !== a.status) onStatusChange(a, next)
              }}
            />
          ) : (
            <StatusChip tone={APPLICATION_STATUS[a.status].tone}>
              {t(APPLICATION_STATUS[a.status].label)}
            </StatusChip>
          ),
      },
      {
        id: 'resume',
        header: t('resume'),
        csv: (a) => (a.resume_url ? 'yes' : 'no'),
        cell: (a) => {
          const link = a.resume_url ? resumeLinks[a.resume_url] : undefined
          if (!a.resume_url) return <span className="text-gray-400 dark:text-gray-500">-</span>
          return link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-sky hover:underline"
            >
              <FileText size={14} />
              {t('appsOpenResume')}
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm text-gray-400 dark:text-gray-500">
              <FileText size={14} />
              {t('loading')}
            </span>
          )
        },
      },
      {
        id: 'applied',
        header: t('appsApplied'),
        sortKey: 'created_at',
        align: 'right',
        csv: (a) => a.created_at?.slice(0, 10),
        cell: (a) => <span className={muted}>{formatShortDate(a.created_at, lang)}</span>,
      },
      {
        id: 'cover',
        header: t('coverMessage'),
        defaultHidden: true,
        wrap: true,
        width: 'max-w-xs',
        csv: (a) => a.cover_message ?? '',
        cell: (a) =>
          a.cover_message ? (
            <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={a.cover_message}>
              {a.cover_message}
            </span>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
    ]
  }, [t, lang, canEdit, onStatusChange, resumeLinks])
}
