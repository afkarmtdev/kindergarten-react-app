import type { ReactNode } from 'react'
import { useT } from '@/hooks/useT'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { JobPosting } from '@/types'
import { formatPay, JOB_TYPE } from '../postingMeta'

interface PostingMobileRowProps {
  posting: JobPosting
  /** The status control: a select when the role may edit, else a chip */
  status: ReactNode
}

/**
 * Stacked Careers row for phones: title and department, then type and status, then pay.
 * Not a link, because the status select sits inside it; Edit is in the row menu.
 */
export function PostingMobileRow({ posting: p, status }: PostingMobileRowProps) {
  const t = useT()
  const pay = formatPay(p.salary_min, p.salary_max)
  return (
    <div className="space-y-1.5 py-0.5 min-w-0">
      <div className="min-w-0">
        <p className="font-extrabold text-gray-900 dark:text-white truncate">{p.title}</p>
        {p.department && (
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{p.department}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusChip tone={JOB_TYPE[p.type].tone}>{t(JOB_TYPE[p.type].label)}</StatusChip>
        {status}
      </div>
      {pay && (
        <p className="text-xs font-bold text-gray-700 dark:text-gray-200 tabular-nums">{pay}</p>
      )}
    </div>
  )
}
