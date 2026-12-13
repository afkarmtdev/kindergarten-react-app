import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, RefreshCw, ShieldAlert, X } from 'lucide-react'
import { incidentsApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useIncidentsStore } from '@/store/incidentsStore'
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
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import type { Incident, IncidentStatus } from '@/types'
import { useIncidentColumns } from './useIncidentColumns'
import {
  INCIDENT_SEVERITIES,
  INCIDENT_SEVERITY,
  INCIDENT_STATUS,
  INCIDENT_STATUSES,
  INCIDENT_TYPE,
  INCIDENT_TYPES,
} from './incidentMeta'
import { IncidentMobileRow } from './components/IncidentMobileRow'
import { IncidentRowActions } from './components/IncidentRowActions'

const TABLE_ID = 'incidents'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function IncidentsPage() {
  usePageTitle('Incidents')
  const t = useT()
  const can = useCan('incidents')
  const canViewStudent = useCan('students').view
  const queryClient = useQueryClient()
  const {
    page,
    search,
    typeFilter,
    severityFilter,
    statusFilter,
    sort,
    order,
    setPage,
    setSearch,
    setTypeFilter,
    setSeverityFilter,
    setStatusFilter,
    setSort,
  } = useIncidentsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  // "View all incidents" on a student profile lands here with ?student_id=
  const [params, setParams] = useSearchParams()
  const studentId = params.get('student_id') ?? undefined

  const [deleting, setDeleting] = useState<Incident | null>(null)

  const filters = {
    search,
    type: typeFilter,
    severity: severityFilter,
    status: statusFilter,
    student_id: studentId,
    sort,
    order,
  }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['incidents', { page, limit, ...filters }],
    queryFn: () => incidentsApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const incidents = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = {
        page: page + 1,
        limit,
        search,
        type: typeFilter,
        severity: severityFilter,
        status: statusFilter,
        student_id: studentId,
        sort,
        order,
      }
      queryClient.prefetchQuery({
        queryKey: ['incidents', next],
        queryFn: () => incidentsApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [
    data,
    page,
    limit,
    search,
    typeFilter,
    severityFilter,
    statusFilter,
    studentId,
    sort,
    order,
    queryClient,
  ])

  const { mutate: setStatus } = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: IncidentStatus }) => {
      if (ids.length === 1) {
        await incidentsApi.update(ids[0], { status })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await incidentsApi.bulkStatus(group, status)).updated
      }
      return updated
    },
    onSuccess: (updated) => {
      toast.success(updated === 1 ? 'Status updated' : `Status updated for ${updated} reports`)
    },
    onError: () => {
      toast.error('Failed to update status. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['incidents-student'] })
    },
  })

  const changeStatus = useCallback(
    (incident: Incident, status: IncidentStatus) => setStatus({ ids: [incident.id], status }),
    [setStatus]
  )
  const columns = useIncidentColumns({
    canEdit: can.edit,
    onStatusChange: can.edit ? changeStatus : undefined,
  })

  const remove = useOptimisticRemove({
    queryKey: ['incidents'],
    remove: async (ids) => {
      if (ids.length === 1) return incidentsApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await incidentsApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Incident report removed' : `${n} incident reports removed`),
    errorMessage: 'Failed to remove incident reports. Please try again.',
    alsoInvalidate: [['incidents-student']],
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => incidentsApi.getAll({ ...filters, page: p, limit: l }))

  const statusOptions = useMemo(
    () =>
      INCIDENT_STATUSES.map((s) => ({
        value: s,
        label: t(INCIDENT_STATUS[s].label),
        tone: INCIDENT_STATUS[s].tone,
      })),
    [t]
  )
  const hasFilters = Boolean(search || typeFilter || severityFilter)
  const hasActions = can.edit || can.delete || canViewStudent
  // The student filter has no name until a row arrives
  const studentName = studentId ? incidents[0]?.students?.full_name : undefined

  const actions = (incident: Incident, variant: 'table' | 'menu') => (
    <IncidentRowActions
      incident={incident}
      variant={variant}
      canEdit={can.edit}
      canViewStudent={canViewStudent}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('daily')}
        title={t('incidents')}
        subtitle={meta ? t('incidentsTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link
              to={studentId ? `/admin/incidents/new?student=${studentId}` : '/admin/incidents/new'}
              className={`${primaryButton} flex-1 md:flex-none`}
            >
              <Plus size={16} />
              {t('newIncidentReport')}
            </Link>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={incidents}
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
                placeholder={t('searchIncidents')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('incidentTypeShort')}
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: '', label: t('all') },
                ...INCIDENT_TYPES.map((it) => ({ value: it, label: t(INCIDENT_TYPE[it].label) })),
              ]}
            />
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('severity')}
              value={severityFilter}
              onChange={setSeverityFilter}
              options={[
                { value: '', label: t('all') },
                ...INCIDENT_SEVERITIES.map((s) => ({
                  value: s,
                  label: t(INCIDENT_SEVERITY[s].label),
                })),
              ]}
            />
            {studentId && (
              <button
                type="button"
                onClick={() => {
                  setParams({})
                  setPage(1)
                }}
                className="h-9 inline-flex items-center gap-1.5 pl-3 pr-2 rounded-xl bg-wash-sky text-ink-sky text-sm font-extrabold"
              >
                {studentName ?? t('incidentOneStudent')}
                <X size={14} />
                <span className="sr-only">{t('clearFilters')}</span>
              </button>
            )}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setTypeFilter('')
                  setSeverityFilter('')
                }}
                className="h-9 px-2 text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              >
                {t('clearFilters')}
              </button>
            )}
          </>
        }
        rowActions={hasActions ? (i) => actions(i, 'table') : undefined}
        mobileRow={(i) => (
          <IncidentMobileRow
            incident={i}
            status={
              can.edit ? (
                <StatusSelect
                  label={`${t('status')}: ${i.students?.full_name ?? ''}`}
                  value={i.status}
                  options={statusOptions}
                  onChange={(value) => {
                    const next = INCIDENT_STATUSES.find((s) => s === value)
                    if (next && next !== i.status) changeStatus(i, next)
                  }}
                />
              ) : (
                <StatusChip tone={INCIDENT_STATUS[i.status].tone}>
                  {t(INCIDENT_STATUS[i.status].label)}
                </StatusChip>
              )
            }
          />
        )}
        mobileActions={hasActions ? (i) => actions(i, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={ShieldAlert}
            title={t('noIncidents')}
            subtitle={search ? t('noResultsFor', { q: search }) : ''}
          />
        }
        fetchAll={fetchAll}
        exportName="incidents"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={RefreshCw}
                  label={t('tableChangeStatus')}
                  options={statusOptions}
                  onSelect={async (value) => {
                    const status = INCIDENT_STATUSES.find((s) => s === value)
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
        itemName={deleting?.students?.full_name ?? t('incidentReports')}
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
