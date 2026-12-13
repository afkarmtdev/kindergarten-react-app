import type { ReactNode } from 'react'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import type { JobApplication } from '@/types'

interface ApplicationMobileRowProps {
  application: JobApplication
  /** The status control: a select when the role may edit, else a chip */
  status: ReactNode
}

/**
 * Stacked Applications row for phones: applicant and status, then posting, phone and date.
 * Not a link, because the status select sits inside it; Edit and the resume are in the row menu.
 */
export function ApplicationMobileRow({ application: a, status }: ApplicationMobileRowProps) {
  const lang = useSettingsStore((s) => s.lang)
  return (
    <div className="space-y-1.5 py-0.5 min-w-0">
      <div className="min-w-0">
        <p className="font-extrabold text-gray-900 dark:text-white truncate">{a.applicant_name}</p>
        {a.posting_title && (
          <p className="text-xs font-bold text-gray-600 dark:text-gray-300 truncate">
            {a.posting_title}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {status}
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          {formatShortDate(a.created_at, lang)}
        </span>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 truncate tabular-nums">
        {a.phone}, {a.email}
      </p>
    </div>
  )
}
