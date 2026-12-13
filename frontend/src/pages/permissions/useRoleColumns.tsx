import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { roleDescription, roleName } from '@/lib/roleLabel'
import { PERMISSION_MODULES, viewableCount } from '@/lib/permissionModules'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { Role } from '@/types'

/** "Everything" for superadmin, otherwise how many modules the role can open */
export function useAccessSummary() {
  const t = useT()
  return (r: Role) =>
    r.key === 'superadmin'
      ? t('permEverything')
      : t('permModulesCount', { n: viewableCount(r.permissions), total: PERMISSION_MODULES.length })
}

export function useRoleColumns(): Column<Role>[] {
  const t = useT()
  const summary = useAccessSummary()

  return useMemo(
    () => [
      {
        id: 'name',
        header: t('permColName'),
        hideable: false,
        cell: (r) => (
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to={`/admin/permissions/roles/${r.id}/edit`}
              className="font-extrabold text-gray-900 dark:text-gray-100 truncate hover:text-ink-peach transition-colors"
            >
              {roleName(t, r)}
            </Link>
            <StatusChip tone={r.is_system ? 'lavender' : 'sky'}>
              {r.is_system ? t('permBuiltIn') : t('permCustom')}
            </StatusChip>
          </div>
        ),
        csv: (r) => roleName(t, r),
      },
      {
        id: 'description',
        header: t('permColDescription'),
        cell: (r) => (
          <span className="text-gray-600 dark:text-gray-300 line-clamp-1">
            {roleDescription(t, r)}
          </span>
        ),
        csv: (r) => roleDescription(t, r),
      },
      {
        id: 'access',
        header: t('permColAccess'),
        cell: (r) => (
          <span className="font-bold text-gray-700 dark:text-gray-200 whitespace-nowrap">
            {summary(r)}
          </span>
        ),
        csv: (r) => summary(r),
      },
      {
        id: 'staff',
        header: t('permColStaff'),
        align: 'right',
        cell: (r) => (
          <span className="tabular-nums font-bold text-gray-700 dark:text-gray-200">
            {r.staff_count}
          </span>
        ),
        csv: (r) => r.staff_count,
      },
    ],
    [t, summary]
  )
}
