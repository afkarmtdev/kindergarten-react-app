import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Briefcase, Plus, RefreshCw, Users } from 'lucide-react'
import { careersApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useCareersStore } from '@/store/careersStore'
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
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import type { JobPosting, JobPostingStatus } from '@/types'
import { useCareersColumns } from './useCareersColumns'
import { JOB_TYPE, JOB_TYPES, POSTING_STATUS, POSTING_STATUSES } from './postingMeta'
import { PostingMobileRow } from './components/PostingMobileRow'
import { PostingRowActions } from './components/PostingRowActions'

const TABLE_ID = 'careers'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100
// The applications page's posting filter and the website's list read postings too
const ALSO_INVALIDATE = [['job-postings-list'], ['careers-public']]

export function CareersPage() {
  usePageTitle('Careers')
  const t = useT()
  const can = useCan('careers')
  const queryClient = useQueryClient()
  const {
    page,
    search,
    statusFilter,
    typeFilter,
    sort,
    order,
    setPage,
    setSearch,
    setStatusFilter,
    setTypeFilter,
    setSort,
  } = useCareersStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  const [deleting, setDeleting] = useState<JobPosting | null>(null)

  const filters = { search, status: statusFilter, type: typeFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['job-postings', { page, limit, ...filters }],
    queryFn: () => careersApi.getPostings({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const postings = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = {
        page: page + 1,
        limit,
        search,
        status: statusFilter,
        type: typeFilter,
        sort,
        order,
      }
      queryClient.prefetchQuery({
        queryKey: ['job-postings', next],
        queryFn: () => careersApi.getPostings(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, statusFilter, typeFilter, sort, order, queryClient])

  const { mutate: setStatus } = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: JobPostingStatus }) => {
      if (ids.length === 1) {
        await careersApi.updatePosting(ids[0], { status })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await careersApi.bulkPostingStatus(group, status)).updated
      }
      return updated
    },
    onSuccess: (updated) => {
      toast.success(updated === 1 ? 'Status updated' : `Status updated for ${updated} postings`)
    },
    onError: () => {
      toast.error('Failed to update status. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['job-postings'] })
      ALSO_INVALIDATE.forEach((key) => queryClient.invalidateQueries({ queryKey: key }))
    },
  })

  const changeStatus = useCallback(
    (posting: JobPosting, status: JobPostingStatus) => setStatus({ ids: [posting.id], status }),
    [setStatus]
  )
  const columns = useCareersColumns({
    canEdit: can.edit,
    onStatusChange: can.edit ? changeStatus : undefined,
  })

  const remove = useOptimisticRemove({
    queryKey: ['job-postings'],
    alsoInvalidate: ALSO_INVALIDATE,
    remove: async (ids) => {
      if (ids.length === 1) return careersApi.deletePosting(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await careersApi.bulkDeletePostings(group)
    },
    successMessage: (n) => (n === 1 ? 'Posting removed' : `${n} postings removed`),
    errorMessage: 'Failed to remove postings. Please try again.',
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => careersApi.getPostings({ ...filters, page: p, limit: l }))

  const statusOptions = useMemo(
    () =>
      POSTING_STATUSES.map((s) => ({
        value: s,
        label: t(POSTING_STATUS[s].label),
        tone: POSTING_STATUS[s].tone,
      })),
    [t]
  )
  const typeOptions = useMemo(
    () => [
      { value: '', label: t('all') },
      ...JOB_TYPES.map((type) => ({ value: type, label: t(JOB_TYPE[type].label) })),
    ],
    [t]
  )

  const actions = (posting: JobPosting, variant: 'table' | 'menu') => (
    <PostingRowActions
      posting={posting}
      variant={variant}
      canEdit={can.edit}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('jobPostings')}
        subtitle={meta ? t('careersTotal', { n: meta.total }) : t('loading')}
        actions={
          <>
            <Link
              to="/admin/careers/applications"
              className={`${secondaryButton} flex-1 md:flex-none`}
            >
              <Users size={16} />
              {t('jobApplications')}
            </Link>
            {can.create && (
              <Link to="/admin/careers/new" className={`${primaryButton} flex-1 md:flex-none`}>
                <Plus size={16} />
                {t('careersNew')}
              </Link>
            )}
          </>
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={postings}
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
                placeholder={t('careersSearch')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('jobType')}
              value={typeFilter}
              onChange={setTypeFilter}
              options={typeOptions}
            />
          </>
        }
        rowActions={(p) => actions(p, 'table')}
        mobileRow={(p) => (
          <PostingMobileRow
            posting={p}
            status={
              can.edit ? (
                <StatusSelect
                  label={`${t('status')}: ${p.title}`}
                  value={p.status}
                  options={statusOptions}
                  onChange={(value) => {
                    const next = POSTING_STATUSES.find((s) => s === value)
                    if (next && next !== p.status) changeStatus(p, next)
                  }}
                />
              ) : (
                <StatusChip tone={POSTING_STATUS[p.status].tone}>
                  {t(POSTING_STATUS[p.status].label)}
                </StatusChip>
              )
            }
          />
        )}
        mobileActions={(p) => actions(p, 'menu')}
        emptyState={
          <EmptyState
            icon={Briefcase}
            title={t('noPostings')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : statusFilter || typeFilter
                  ? ''
                  : can.create
                    ? t('addFirstPosting')
                    : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="job-postings"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={RefreshCw}
                  label={t('tableChangeStatus')}
                  options={statusOptions}
                  onSelect={async (value) => {
                    const status = POSTING_STATUSES.find((s) => s === value)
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
        itemName={deleting?.title}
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
