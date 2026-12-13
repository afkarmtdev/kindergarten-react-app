import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { parentsApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useParentsStore } from '@/store/parentsStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useOptimisticRemove } from '@/hooks/useOptimisticRemove'
import { useCan } from '@/hooks/useAccess'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import type { Parent } from '@/types'
import { useParentColumns } from './useParentColumns'
import { ParentMobileRow } from './components/ParentMobileRow'
import { ParentRowActions } from './components/ParentRowActions'

const TABLE_ID = 'parents'
const DEFAULT_LIMIT = 12
const BULK_LIMIT = 100

export function ParentsPage() {
  usePageTitle('Parents')
  const t = useT()
  const can = useCan('parents')
  const queryClient = useQueryClient()
  const { page, search, portalFilter, sort, order, setPage, setSearch, setPortalFilter, setSort } =
    useParentsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const columns = useParentColumns(can.edit)

  const [deleting, setDeleting] = useState<Parent | null>(null)

  const filters = { search, portal: portalFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['parents', { page, limit, ...filters }],
    queryFn: () => parentsApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const parents = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = { page: page + 1, limit, search, portal: portalFilter, sort, order }
      queryClient.prefetchQuery({
        queryKey: ['parents', next],
        queryFn: () => parentsApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, portalFilter, sort, order, queryClient])

  const remove = useOptimisticRemove({
    queryKey: ['parents'],
    remove: async (ids) => {
      if (ids.length === 1) return parentsApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await parentsApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Parent removed' : `${n} parents removed`),
    errorMessage: 'Failed to remove parents. Please try again.',
    // Students show their parent's name and phone
    alsoInvalidate: [['students']],
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => parentsApi.getAll({ ...filters, page: p, limit: l }))

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('people')}
        title={t('parents')}
        subtitle={meta ? t('parentsTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link to="/admin/parents/new" className={`${primaryButton} flex-1 md:flex-none`}>
              <Plus size={16} />
              {t('newParent')}
            </Link>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={parents}
        isLoading={isLoading}
        isFetching={isFetching}
        sort={{ key: sort, order }}
        onSortChange={(s) => setSort(s.key, s.order)}
        page={page}
        totalPages={meta?.totalPages ?? 0}
        total={meta?.total ?? 0}
        limit={limit}
        onPageChange={setPage}
        selectionKey={JSON.stringify(filters)}
        tabs={
          <StatusTabs
            tabs={[
              { value: '', label: t('all') },
              { value: 'yes', label: t('portalIssued') },
              { value: 'no', label: t('portalNone') },
            ]}
            value={portalFilter}
            onChange={setPortalFilter}
            count={meta?.total}
          />
        }
        filters={
          <div className="w-full md:w-72">
            <SearchBar
              compact
              value={search}
              onChange={setSearch}
              placeholder={t('searchParents')}
            />
          </div>
        }
        rowActions={
          can.edit || can.delete
            ? (p) => (
                <ParentRowActions
                  parent={p}
                  canEdit={can.edit}
                  onDelete={can.delete ? setDeleting : undefined}
                />
              )
            : undefined
        }
        mobileRow={(p) => <ParentMobileRow parent={p} canEdit={can.edit} />}
        emptyState={
          <EmptyState
            icon={Users}
            title={t('noParentsFound')}
            subtitle={
              search ? t('noResultsFor', { q: search }) : can.create ? t('addFirstParent') : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="parents"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
      />

      <DeleteDialog
        show={!!deleting}
        itemName={deleting?.full_name}
        onConfirm={() => {
          const id = deleting?.id
          setDeleting(null)
          if (id) remove.mutate([id])
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
