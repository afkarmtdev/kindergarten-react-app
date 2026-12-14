import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { permissionsApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { useOptimisticRemove } from '@/hooks/useOptimisticRemove'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { DataTable } from '@/components/ui/data-table/DataTable'
import type { Role } from '@/types'
import { useRoleColumns } from '../useRoleColumns'
import { RoleMobileRow } from './RoleMobileRow'
import { RoleRowActions } from './RoleRowActions'

// Id kept from when this was a Permissions tab, so saved page sizes carry over
const TABLE_ID = 'permissions-roles'
const DEFAULT_LIMIT = 20
const NO_SORT = { key: 'name', order: 'asc' as const }

/** Built-in roles first, then custom ones by name; a school has few, so they page locally */
export function RolesTable() {
  const t = useT()
  const columns = useRoleColumns()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const [page, setPage] = useState(1)
  const [deleting, setDeleting] = useState<Role | null>(null)

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['permissions', 'roles'],
    queryFn: permissionsApi.getRoles,
  })
  const roles = data?.data ?? []
  const totalPages = Math.max(1, Math.ceil(roles.length / limit))
  const current = Math.min(page, totalPages)

  const remove = useOptimisticRemove({
    queryKey: ['permissions', 'roles'],
    remove: async (ids) => {
      for (const id of ids) await permissionsApi.deleteRole(id)
    },
    successMessage: () => 'Role deleted',
    errorMessage: 'Failed to delete role. Please try again.',
  })

  return (
    <>
      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={roles.slice((current - 1) * limit, current * limit)}
        isLoading={isLoading}
        isFetching={isFetching}
        sort={NO_SORT}
        onSortChange={() => {}}
        page={current}
        totalPages={totalPages}
        total={roles.length}
        limit={limit}
        onPageChange={setPage}
        selectionKey="roles"
        rowActions={(r) => <RoleRowActions role={r} onDelete={setDeleting} />}
        mobileRow={(r) => <RoleMobileRow role={r} />}
        emptyState={<EmptyState icon={ShieldCheck} title={t('noResultsFound')} />}
      />
      <DeleteDialog
        show={!!deleting}
        itemName={deleting?.name}
        onConfirm={() => {
          const id = deleting?.id
          setDeleting(null)
          if (id) remove.mutate([id])
        }}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
