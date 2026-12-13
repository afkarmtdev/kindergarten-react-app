import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, LayoutList, Plus } from 'lucide-react'
import { feePlansApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useFeePlansStore } from '@/store/feePlansStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useOptimisticRemove } from '@/hooks/useOptimisticRemove'
import { useCan } from '@/hooks/useAccess'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton, secondaryButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { GenerateFeesModal } from '@/components/admin/GenerateFeesModal'
import { FEE_TYPE, FEE_TYPES } from '@/pages/fees/feeStatus'
import type { FeePlan } from '@/types'
import { useFeePlanColumns } from './useFeePlanColumns'
import { FeePlanMobileRow } from './components/FeePlanMobileRow'
import { FeePlanRowActions } from './components/FeePlanRowActions'

const TABLE_ID = 'fee-plans'
const DEFAULT_LIMIT = 12
const BULK_LIMIT = 100

export function FeePlansPage() {
  usePageTitle('Fee Plans')
  const t = useT()
  const can = useCan('fees')
  const queryClient = useQueryClient()
  const { page, search, typeFilter, sort, order, setPage, setSearch, setTypeFilter, setSort } =
    useFeePlansStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const columns = useFeePlanColumns(can.edit)

  const [deleting, setDeleting] = useState<FeePlan | null>(null)
  const [using, setUsing] = useState<FeePlan | null>(null)

  const filters = { search, type: typeFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['fee-plans', { page, limit, ...filters }],
    queryFn: () => feePlansApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const plans = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = { page: page + 1, limit, search, type: typeFilter, sort, order }
      queryClient.prefetchQuery({
        queryKey: ['fee-plans', next],
        queryFn: () => feePlansApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, typeFilter, sort, order, queryClient])

  const remove = useOptimisticRemove({
    queryKey: ['fee-plans'],
    remove: async (ids) => {
      if (ids.length === 1) return feePlansApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await feePlansApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Fee plan removed' : `${n} fee plans removed`),
    errorMessage: 'Failed to remove fee plans. Please try again.',
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => feePlansApi.getAll({ ...filters, page: p, limit: l }))

  const actions = (plan: FeePlan, variant: 'table' | 'menu') => (
    <FeePlanRowActions
      plan={plan}
      variant={variant}
      canEdit={can.edit}
      onUse={can.create ? setUsing : undefined}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )
  const hasActions = can.create || can.edit || can.delete

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('finance')}
        title={t('feePlans')}
        subtitle={meta ? t('feePlansTotal', { n: meta.total }) : t('loading')}
        actions={
          <>
            <Link to="/admin/fees" className={`${secondaryButton} flex-1 md:flex-none`}>
              <ArrowLeft size={16} />
              {t('fees')}
            </Link>
            {can.create && (
              <Link to="/admin/fee-plans/new" className={`${primaryButton} flex-1 md:flex-none`}>
                <Plus size={16} />
                {t('newFeePlan')}
              </Link>
            )}
          </>
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={plans}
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
        filters={
          <>
            <div className="w-full md:w-72">
              <SearchBar
                compact
                value={search}
                onChange={setSearch}
                placeholder={t('searchFeePlans')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('feeType')}
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: '', label: t('all') },
                ...FEE_TYPES.map((ft) => ({ value: ft, label: t(FEE_TYPE[ft].label) })),
              ]}
            />
          </>
        }
        rowActions={hasActions ? (p) => actions(p, 'table') : undefined}
        mobileRow={(p) => <FeePlanMobileRow plan={p} canEdit={can.edit} />}
        mobileActions={hasActions ? (p) => actions(p, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={LayoutList}
            title={t('noFeePlansFound')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : can.create && !typeFilter
                  ? t('addFirstFeePlan')
                  : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="fee-plans"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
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
      {using && <GenerateFeesModal prefillPlan={using} onClose={() => setUsing(null)} />}
    </div>
  )
}
