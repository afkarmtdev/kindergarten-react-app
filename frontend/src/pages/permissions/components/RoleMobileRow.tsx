import { Link } from 'react-router-dom'
import { ChevronRight, Users } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { roleDescription, roleName } from '@/lib/roleLabel'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Role } from '@/types'
import { useAccessSummary } from '../useRoleColumns'

/** Phone row: name and type, then description, then access and staff count */
export function RoleMobileRow({ role: r }: { role: Role }) {
  const t = useT()
  const summary = useAccessSummary()
  return (
    <Link to={`/admin/permissions/roles/${r.id}/edit`} className="flex items-start gap-3">
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-extrabold text-gray-900 dark:text-gray-100 truncate">
            {roleName(t, r)}
          </p>
          <StatusChip tone={r.is_system ? 'lavender' : 'sky'}>
            {r.is_system ? t('permBuiltIn') : t('permCustom')}
          </StatusChip>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
          {roleDescription(t, r)}
        </p>
        <p className="flex items-center gap-3 text-xs font-bold text-gray-600 dark:text-gray-300">
          <span>{summary(r)}</span>
          <span className="inline-flex items-center gap-1 tabular-nums" title={t('permColStaff')}>
            <Users size={12} className="text-gray-400 dark:text-gray-500" />
            {r.staff_count}
          </span>
        </p>
      </div>
      <ChevronRight size={16} className="mt-1 shrink-0 text-gray-400 dark:text-gray-500" />
    </Link>
  )
}
