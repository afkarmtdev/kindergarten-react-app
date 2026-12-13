import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, Plus, School } from 'lucide-react'
import { classesApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useClassesStore } from '@/store/classesStore'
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
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { GraduateClassModal } from '@/components/admin/GraduateClassModal'
import type { ClassRoom } from '@/types'
import { useClassColumns } from './useClassColumns'
import { ClassMobileRow } from './components/ClassMobileRow'
import { ClassRowActions } from './components/ClassRowActions'
import { CLASS_STATUS, CLASS_STATUSES } from './classStatus'

const TABLE_ID = 'classes'
const DEFAULT_LIMIT = 12
const BULK_LIMIT = 100

export function ClassesPage() {
  usePageTitle('Classes')
  const t = useT()
  const can = useCan('classes')
  const queryClient = useQueryClient()
  const {
    page,
    search,
    statusFilter,
    yearFilter,
    sort,
    order,
    setPage,
    setSearch,
    setStatusFilter,
    setYearFilter,
    setSort,
  } = useClassesStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const columns = useClassColumns(can.edit)

  const [deleting, setDeleting] = useState<ClassRoom | null>(null)
  const [closing, setClosing] = useState<ClassRoom | null>(null)

  const { data: yearsData, isPending: yearsPending } = useQuery({
    queryKey: ['classes', 'years'],
    queryFn: classesApi.getYears,
    staleTime: 60_000,
  })
  // Until a year is picked the page follows the school's current year
  const year = yearFilter ?? yearsData?.current ?? ''
  const filters = { search, status: statusFilter, year, sort, order }
  // Wait for the current year, or the first paint would list every year
  const ready = yearFilter !== null || !yearsPending

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['classes', { page, limit, ...filters }],
    queryFn: () => classesApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
    enabled: ready,
  })
  const classes = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = { page: page + 1, limit, search, status: statusFilter, year, sort, order }
      queryClient.prefetchQuery({
        queryKey: ['classes', next],
        queryFn: () => classesApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, statusFilter, year, sort, order, queryClient])

  const remove = useOptimisticRemove({
    queryKey: ['classes'],
    remove: async (ids) => {
      if (ids.length === 1) return classesApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await classesApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Class removed' : `${n} classes removed`),
    errorMessage: 'Failed to remove classes. Please try again.',
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => classesApi.getAll({ ...filters, page: p, limit: l }))

  // Batches of the running year are open; every other year is listed whole
  const pickYear = (next: string) =>
    setYearFilter(next, next !== '' && next === yearsData?.current ? 'active' : '')

  const yearOptions = [
    { value: '', label: t('allYears') },
    ...(yearsData?.years ?? []).map((y) => ({
      value: y,
      label: y === yearsData?.current ? t('currentYearTag', { year: y }) : y,
    })),
  ]

  const actions = (c: ClassRoom, variant: 'table' | 'menu') => (
    <ClassRowActions
      classroom={c}
      variant={variant}
      canEdit={can.edit}
      onClose={can.edit ? setClosing : undefined}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('people')}
        title={t('classes')}
        subtitle={meta ? t('classesTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <>
              {can.edit && (
                <Link
                  to="/admin/classes/new-year"
                  className={`${secondaryButton} flex-1 md:flex-none`}
                >
                  <CalendarPlus size={16} />
                  {t('startNewYear')}
                </Link>
              )}
              <Link to="/admin/classes/new" className={`${primaryButton} flex-1 md:flex-none`}>
                <Plus size={16} />
                {t('newClass')}
              </Link>
            </>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={classes}
        isLoading={isLoading || !ready}
        isFetching={isFetching}
        sort={{ key: sort, order }}
        onSortChange={(s) => setSort(s.key, s.order)}
        page={page}
        totalPages={meta?.totalPages ?? 0}
        total={meta?.total ?? 0}
        limit={limit}
        onPageChange={setPage}
        selectionKey={JSON.stringify(filters)}
        // A closed batch is history: it is not deleted, alone or in bulk
        isRowSelectable={(c) => c.status === 'active'}
        rowClassName={(c) => (c.status === 'graduated' ? 'opacity-70' : '')}
        tabs={
          <StatusTabs
            tabs={[
              { value: '', label: t('all') },
              ...CLASS_STATUSES.map((s) => ({ value: s, label: t(CLASS_STATUS[s].label) })),
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
            count={meta?.total}
          />
        }
        filters={
          <>
            <div className="w-full md:w-72">
              <SearchBar
                compact
                value={search}
                onChange={setSearch}
                placeholder={t('searchClasses')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('academicYear')}
              value={year}
              onChange={pickYear}
              options={yearOptions}
            />
          </>
        }
        rowActions={(c) => actions(c, 'table')}
        mobileRow={(c) => <ClassMobileRow classroom={c} canEdit={can.edit} />}
        mobileActions={can.edit || can.delete ? (c) => actions(c, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={School}
            title={t('noClassesFound')}
            subtitle={
              search ? t('noResultsFor', { q: search }) : can.create ? t('createFirstClass') : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="classes"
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
      <GraduateClassModal open={!!closing} classroom={closing} onClose={() => setClosing(null)} />
    </div>
  )
}
