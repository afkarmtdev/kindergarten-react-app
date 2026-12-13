import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { StaffAccount } from '@/types'
import { STAFF_STATUS } from '../staffStatus'

/** Phone row: name and status, then email and role */
export function StaffMobileRow({ account: a }: { account: StaffAccount }) {
  const t = useT()
  const status = STAFF_STATUS[a.status]
  return (
    <Link to={`/admin/permissions/staff/${a.id}/edit`} className="flex items-start gap-3">
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <AvatarCell name={a.full_name || a.email} size="list" />
          <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>
        </div>
        <div className="pl-[52px] text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
          <p className="truncate">{a.email}</p>
          {a.role_name && (
            <p className="font-bold text-gray-600 dark:text-gray-300">{a.role_name}</p>
          )}
        </div>
      </div>
      <ChevronRight size={16} className="mt-3 shrink-0 text-gray-400 dark:text-gray-500" />
    </Link>
  )
}
