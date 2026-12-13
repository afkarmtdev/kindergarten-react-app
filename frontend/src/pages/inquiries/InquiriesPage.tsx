import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Inbox, Plus, RefreshCw } from 'lucide-react'
import { inquiriesApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useInquiriesStore } from '@/store/inquiriesStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useOptimisticRemove } from '@/hooks/useOptimisticRemove'
import { useCan } from '@/hooks/useAccess'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton, toolButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import type { Inquiry, InquiryStatus } from '@/types'
import { useInquiryColumns } from './useInquiryColumns'
import { INQUIRY_STATUS, INQUIRY_STATUSES } from './inquiryStatus'
import { InquiryMobileRow } from './components/InquiryMobileRow'
import { InquiryRowActions } from './components/InquiryRowActions'

const TABLE_ID = 'inquiries'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function InquiriesPage() {
  usePageTitle('Enquiries')
  const t = useT()
  const can = useCan('inquiries')
  const canStudents = useCan('students')
  const queryClient = useQueryClient()
  const {
    page,
    search,
    statusFilter,
    dateFrom,
    dateTo,
    sort,
    order,
    setPage,
    setSearch,
    setStatusFilter,
    setDateFrom,
    setDateTo,
    setSort,
    clearFilters,
  } = useInquiriesStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  const [deleting, setDeleting] = useState<Inquiry | null>(null)

  const filters = { search, status: statusFilter, from: dateFrom, to: dateTo, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['inquiries', { page, limit, ...filters }],
    queryFn: () => inquiriesApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const inquiries = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = {
        page: page + 1,
        limit,
        search,
        status: statusFilter,
        from: dateFrom,
        to: dateTo,
        sort,
        order,
      }
      queryClient.prefetchQuery({
        queryKey: ['inquiries', next],
        queryFn: () => inquiriesApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, statusFilter, dateFrom, dateTo, sort, order, queryClient])

  const { mutate: setStatus } = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: InquiryStatus }) => {
      if (ids.length === 1) {
        await inquiriesApi.updateStatus(ids[0], status)
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await inquiriesApi.bulkStatus(group, status)).updated
      }
      return updated
    },
    onSuccess: (updated) => {
      toast.success(updated === 1 ? 'Status updated' : `Status updated for ${updated} enquiries`)
    },
    onError: () => {
      toast.error('Failed to update status. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['inquiries'] })
    },
  })

  const changeStatus = useCallback(
    (inquiry: Inquiry, status: InquiryStatus) => setStatus({ ids: [inquiry.id], status }),
    [setStatus]
  )
  const columns = useInquiryColumns({
    canEdit: can.edit,
    onStatusChange: can.edit ? changeStatus : undefined,
  })

  const remove = useOptimisticRemove({
    queryKey: ['inquiries'],
    remove: async (ids) => {
      if (ids.length === 1) return inquiriesApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await inquiriesApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Enquiry removed' : `${n} enquiries removed`),
    errorMessage: 'Failed to remove enquiries. Please try again.',
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => inquiriesApi.getAll({ ...filters, page: p, limit: l }))

  const statusOptions = useMemo(
    () =>
      INQUIRY_STATUSES.map((s) => ({
        value: s,
        label: t(INQUIRY_STATUS[s].label),
        tone: INQUIRY_STATUS[s].tone,
      })),
    [t]
  )
  const hasFilters = Boolean(search || dateFrom || dateTo)
  const canEnrol = canStudents.create && can.edit
  const hasActions = can.edit || can.delete || canEnrol || canStudents.view
  const dateInput =
    'min-w-0 flex-1 bg-transparent font-bold text-gray-800 dark:text-gray-100 focus:outline-none dark:[color-scheme:dark]'

  const actions = (inquiry: Inquiry, variant: 'table' | 'menu') => (
    <InquiryRowActions
      inquiry={inquiry}
      variant={variant}
      canEdit={can.edit}
      canEnrol={canEnrol}
      canViewStudent={canStudents.view}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('inquiries')}
        subtitle={meta ? t('inquiriesTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link to="/admin/inquiries/new" className={`${primaryButton} flex-1 md:flex-none`}>
              <Plus size={16} />
              {t('newInquiry')}
            </Link>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={inquiries}
        isLoading={isLoading}
        isFetching={isFetching}
        sort={{ key: sort, order }}
        onSortChange={(s) => setSort(s.key, s.order)}
        page={page}
        totalPages={meta?.totalPages ?? 0}
        total={meta?.total ?? 0}
        limit={limit}
        limitOptions={[10, 20, 50, 100]}
        onPageChange={setPage}
        selectionKey={JSON.stringify(filters)}
        tabs={
          <StatusTabs
            tabs={[{ value: '', label: t('all') }, ...statusOptions]}
            value={statusFilter}
            onChange={setStatusFilter}
            count={meta?.total}
          />
        }
        filters={
          <>
            <div className="w-full md:w-64">
              <SearchBar
                compact
                value={search}
                onChange={setSearch}
                placeholder={t('searchInquiries')}
              />
            </div>
            <label className={`${toolButton} flex-1 md:flex-none cursor-pointer`}>
              <span className="text-gray-500 dark:text-gray-400 font-semibold">
                {t('fromDate')}
              </span>
              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                className={dateInput}
              />
            </label>
            <label className={`${toolButton} flex-1 md:flex-none cursor-pointer`}>
              <span className="text-gray-500 dark:text-gray-400 font-semibold">{t('toDate')}</span>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                className={dateInput}
              />
            </label>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-9 px-2 text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              >
                {t('clearFilters')}
              </button>
            )}
          </>
        }
        rowActions={hasActions ? (i) => actions(i, 'table') : undefined}
        mobileRow={(i) => (
          <InquiryMobileRow
            inquiry={i}
            status={
              can.edit ? (
                <StatusSelect
                  label={`${t('status')}: ${i.parent_name}`}
                  value={i.status}
                  options={statusOptions}
                  onChange={(value) => {
                    const next = INQUIRY_STATUSES.find((s) => s === value)
                    if (next && next !== i.status) changeStatus(i, next)
                  }}
                />
              ) : (
                <StatusChip tone={INQUIRY_STATUS[i.status].tone}>
                  {t(INQUIRY_STATUS[i.status].label)}
                </StatusChip>
              )
            }
          />
        )}
        mobileActions={(i) => actions(i, 'menu')}
        emptyState={
          <EmptyState
            icon={Inbox}
            title={t('noInquiriesFound')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : hasFilters || statusFilter
                  ? ''
                  : t('noInquiriesFoundSub')
            }
          />
        }
        fetchAll={fetchAll}
        exportName="enquiries"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={RefreshCw}
                  label={t('tableChangeStatus')}
                  options={statusOptions}
                  onSelect={async (value) => {
                    const status = INQUIRY_STATUSES.find((s) => s === value)
                    if (!status) return
                    const ids = await getIds()
                    clear()
                    setStatus({ ids, status })
                  }}
                />
              )
            : undefined
        }
      />

      <DeleteDialog
        show={!!deleting}
        itemName={deleting?.parent_name}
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
