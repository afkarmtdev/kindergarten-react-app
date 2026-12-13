import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Briefcase, Inbox, RefreshCw } from 'lucide-react'
import { careersApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useJobApplicationsStore } from '@/store/jobApplicationsStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useOptimisticRemove } from '@/hooks/useOptimisticRemove'
import { useCan } from '@/hooks/useAccess'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { secondaryButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import type { ApplicationStatus, JobApplication } from '@/types'
import { useApplicationColumns } from './useApplicationColumns'
import { useResumeLinks } from './useResumeLinks'
import { APPLICATION_STATUS, APPLICATION_STATUSES } from './applicationStatus'
import { ApplicationMobileRow } from './components/ApplicationMobileRow'
import { ApplicationRowActions } from './components/ApplicationRowActions'

const TABLE_ID = 'job-applications'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

/** /admin/careers/applications, optionally ?posting_id= when opened from a posting */
export function JobApplicationsPage() {
  usePageTitle('Applications')
  const t = useT()
  const can = useCan('careers')
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    page,
    search,
    statusFilter,
    postingFilter,
    sort,
    order,
    setPage,
    setSearch,
    setStatusFilter,
    setPostingFilter,
    setSort,
  } = useJobApplicationsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  // Opened from a posting: take its id into the filter, then drop it from the address so a
  // later change of filter is not undone on the next visit
  const urlPosting = searchParams.get('posting_id')
  useEffect(() => {
    if (urlPosting) {
      setPostingFilter(urlPosting)
      setSearchParams({}, { replace: true })
    }
  }, [urlPosting, setPostingFilter, setSearchParams])

  const [deleting, setDeleting] = useState<JobApplication | null>(null)

  // Every posting, for the filter (drafts and closed ones still hold applications)
  const { data: postingsData } = useQuery({
    queryKey: ['job-postings-list'],
    queryFn: () => careersApi.getPostings({ limit: 100, sort: 'title', order: 'asc' }),
    staleTime: 60_000,
  })

  const filters = { search, status: statusFilter, posting_id: postingFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['job-applications', { page, limit, ...filters }],
    queryFn: () => careersApi.getApplications({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const applications = data?.data ?? []
  const meta = data?.meta
  const resumeLinks = useResumeLinks(applications.map((a) => a.resume_url))

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = {
        page: page + 1,
        limit,
        search,
        status: statusFilter,
        posting_id: postingFilter,
        sort,
        order,
      }
      queryClient.prefetchQuery({
        queryKey: ['job-applications', next],
        queryFn: () => careersApi.getApplications(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, statusFilter, postingFilter, sort, order, queryClient])

  const { mutate: setStatus } = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: ApplicationStatus }) => {
      if (ids.length === 1) {
        await careersApi.updateApplication(ids[0], { status })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await careersApi.bulkApplicationStatus(group, status)).updated
      }
      return updated
    },
    onSuccess: (updated) => {
      toast.success(updated === 1 ? 'Status updated' : `Status updated for ${updated} applications`)
    },
    onError: () => {
      toast.error('Failed to update status. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] })
    },
  })

  const changeStatus = useCallback(
    (application: JobApplication, status: ApplicationStatus) =>
      setStatus({ ids: [application.id], status }),
    [setStatus]
  )
  const columns = useApplicationColumns({
    canEdit: can.edit,
    onStatusChange: can.edit ? changeStatus : undefined,
    resumeLinks,
  })

  const remove = useOptimisticRemove({
    queryKey: ['job-applications'],
    remove: async (ids) => {
      if (ids.length === 1) return careersApi.deleteApplication(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await careersApi.bulkDeleteApplications(group)
    },
    successMessage: (n) => (n === 1 ? 'Application removed' : `${n} applications removed`),
    errorMessage: 'Failed to remove applications. Please try again.',
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => careersApi.getApplications({ ...filters, page: p, limit: l }))

  const statusOptions = useMemo(
    () =>
      APPLICATION_STATUSES.map((s) => ({
        value: s,
        label: t(APPLICATION_STATUS[s].label),
        tone: APPLICATION_STATUS[s].tone,
      })),
    [t]
  )
  const postingOptions = useMemo(() => {
    const postings = postingsData?.data ?? []
    const options = [
      { value: '', label: t('all') },
      ...postings.map((p) => ({ value: p.id, label: p.title })),
    ]
    // A filter on a posting outside the first 100 still reads as itself
    if (postingFilter && !postings.some((p) => p.id === postingFilter)) {
      const title = data?.data.find((a) => a.posting_id === postingFilter)?.posting_title
      options.push({ value: postingFilter, label: title ?? t('careersPosting') })
    }
    return options
  }, [postingsData, postingFilter, data, t])

  const actions = (a: JobApplication, variant: 'table' | 'menu') => (
    <ApplicationRowActions
      application={a}
      variant={variant}
      resumeLink={a.resume_url ? resumeLinks[a.resume_url] : undefined}
      canEdit={can.edit}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('jobApplications')}
        subtitle={meta ? t('appsTotal', { n: meta.total }) : t('loading')}
        actions={
          <Link to="/admin/careers" className={`${secondaryButton} flex-1 md:flex-none`}>
            <Briefcase size={16} />
            {t('jobPostings')}
          </Link>
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={applications}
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
            <div className="w-full md:w-72">
              <SearchBar
                compact
                value={search}
                onChange={setSearch}
                placeholder={t('appsSearch')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none md:max-w-xs"
              label={t('careersPosting')}
              value={postingFilter}
              onChange={setPostingFilter}
              options={postingOptions}
            />
          </>
        }
        rowActions={(a) => actions(a, 'table')}
        mobileRow={(a) => (
          <ApplicationMobileRow
            application={a}
            status={
              can.edit ? (
                <StatusSelect
                  label={`${t('status')}: ${a.applicant_name}`}
                  value={a.status}
                  options={statusOptions}
                  onChange={(value) => {
                    const next = APPLICATION_STATUSES.find((s) => s === value)
                    if (next && next !== a.status) changeStatus(a, next)
                  }}
                />
              ) : (
                <StatusChip tone={APPLICATION_STATUS[a.status].tone}>
                  {t(APPLICATION_STATUS[a.status].label)}
                </StatusChip>
              )
            }
          />
        )}
        mobileActions={(a) => actions(a, 'menu')}
        emptyState={
          <EmptyState
            icon={Inbox}
            title={t('noApplications')}
            subtitle={search ? t('noResultsFor', { q: search }) : ''}
          />
        }
        fetchAll={fetchAll}
        exportName="job-applications"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={RefreshCw}
                  label={t('tableChangeStatus')}
                  options={statusOptions}
                  onSelect={async (value) => {
                    const status = APPLICATION_STATUSES.find((s) => s === value)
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
        itemName={deleting?.applicant_name}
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
