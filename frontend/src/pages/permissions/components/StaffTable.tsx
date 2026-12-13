import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { UserRound } from 'lucide-react'
import { permissionsApi } from '@/lib/api'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { roleName } from '@/lib/roleLabel'
import { useT } from '@/hooks/useT'
import { usePermissionsStore } from '@/store/permissionsStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { useStaffColumns } from '../useStaffColumns'
import { STAFF_STATUS, STAFF_STATUSES } from '../staffStatus'
import { StaffMobileRow } from './StaffMobileRow'
import { StaffRowActions } from './StaffRowActions'

const TABLE_ID = 'permissions-staff'
const DEFAULT_LIMIT = 20
const NO_SORT = { key: 'name', order: 'asc' as const }

/** Every Supabase Auth login with its role, sorted by name on the server */
export function StaffTable({ tabs }: { tabs: ReactNode }) {
  const t = useT()
  const columns = useStaffColumns()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const {
    page,
    search,
    roleFilter,
    statusFilter,
    setPage,
    setSearch,
    setRoleFilter,
    setStatusFilter,
  } = usePermissionsStore()

  const filters = { search, role_id: roleFilter, status: statusFilter }

  const { data: rolesData } = useQuery({
    queryKey: ['permissions', 'roles'],
    queryFn: permissionsApi.getRoles,
    staleTime: 60_000,
  })

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['permissions', 'staff', { page, limit, ...filters }],
    queryFn: () => permissionsApi.getStaff({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
  })
  const meta = data?.meta

  return (
    <DataTable
      tableId={TABLE_ID}
      columns={columns}
      rows={data?.data ?? []}
      isLoading={isLoading}
      isFetching={isFetching}
      sort={NO_SORT}
      onSortChange={() => {}}
      page={page}
      totalPages={meta?.totalPages ?? 0}
      total={meta?.total ?? 0}
      limit={limit}
      onPageChange={setPage}
      selectionKey={JSON.stringify(filters)}
      tabs={tabs}
      filters={
        <>
          <div className="w-full md:w-72">
            <SearchBar
              compact
              value={search}
              onChange={setSearch}
              placeholder={t('permSearchStaff')}
            />
          </div>
          <FilterSelect
            className="flex-1 md:flex-none"
            label={t('permColRole')}
            value={roleFilter}
            onChange={setRoleFilter}
            options={[
              { value: '', label: t('all') },
              ...(rolesData?.data ?? []).map((r) => ({ value: r.id, label: roleName(t, r) })),
            ]}
          />
          <FilterSelect
            className="flex-1 md:flex-none"
            label={t('permColStatus')}
            value={statusFilter}
            onChange={(v) => setStatusFilter(STAFF_STATUSES.find((s) => s === v) ?? '')}
            options={[
              { value: '', label: t('all') },
              ...STAFF_STATUSES.map((s) => ({ value: s, label: t(STAFF_STATUS[s].label) })),
            ]}
          />
        </>
      }
      rowActions={(a) => <StaffRowActions account={a} />}
      mobileRow={(a) => <StaffMobileRow account={a} />}
      emptyState={
        <EmptyState
          icon={UserRound}
          title={t('noResultsFound')}
          subtitle={search ? t('noResultsFor', { q: search }) : undefined}
        />
      }
      fetchAll={() =>
        fetchAllPages((p, l) => permissionsApi.getStaff({ page: p, limit: l, ...filters }))
      }
      exportName="staff"
    />
  )
}
