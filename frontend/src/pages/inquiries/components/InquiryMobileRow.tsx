import type { ReactNode } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import type { Inquiry } from '@/types'

interface InquiryMobileRowProps {
  inquiry: Inquiry
  /** The status control: a select when the role may edit, else a chip */
  status: ReactNode
}

/**
 * Stacked Enquiries row for phones: parent and status, then child, phone and date, then the
 * message. Not a link, because the status select sits inside it; Edit is in the row menu.
 */
export function InquiryMobileRow({ inquiry: i, status }: InquiryMobileRowProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  return (
    <div className="space-y-1.5 py-0.5">
      <p className="font-extrabold text-gray-900 dark:text-white truncate">{i.parent_name}</p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {status}
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          {formatShortDate(i.created_at, lang)}
        </span>
      </div>
      <div className="text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
        <p className="truncate">
          <span className="font-bold text-gray-700 dark:text-gray-200">{i.child_name}</span>,{' '}
          {t('yearsShort', { n: i.child_age })}
          <span className="tabular-nums">, {i.phone}</span>
        </p>
        {i.message && <p className="line-clamp-2">{i.message}</p>}
      </div>
    </div>
  )
}
