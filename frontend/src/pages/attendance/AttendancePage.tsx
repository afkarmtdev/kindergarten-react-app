import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { CalendarCheck, CheckCheck, Eye, ListChecks, Printer, Save } from 'lucide-react'
import { attendanceApi, classesApi, type PaginatedResponse } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { formatShortDate } from '@/lib/utils'
import { useAttendanceStore, type PendingMark } from '@/store/attendanceStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useCan } from '@/hooks/useAccess'
import { useAttendanceRealtime } from '@/hooks/useAttendanceRealtime'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton, secondaryButton, toolButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import { DayStepper } from '@/components/ui/data-table/DayStepper'
import type { ClassRoom } from '@/types'
import { useAttendanceColumns } from './useAttendanceColumns'
import { STATUSES, isStatus, toMarks, type SheetRow } from './attendanceMeta'
import { AttendanceMobileRow } from './components/AttendanceMobileRow'
import { AttendanceRowActions } from './components/AttendanceRowActions'
import { AttendancePrintView } from './components/AttendancePrintView'

const TABLE_ID = 'attendance'
const DEFAULT_LIMIT = 50
const BULK_LIMIT = 100

type ApiRow = Omit<SheetRow, 'id'>

/** The API pairs each child with their mark; the table keys rows on the child */
const toSheet = (res: PaginatedResponse<ApiRow>): PaginatedResponse<SheetRow> => ({
  ...res,
  data: res.data.map((r) => ({ ...r, id: r.student.id })),
})

/** Every attendance query: the register, the dashboard cards, a student's history and heatmap */
const isAttendanceKey = (key: readonly unknown[]) => String(key[0]).startsWith('attendance')

/** /admin/attendance: one day's register, a row per active child, marked in place */
export function AttendancePage() {
  usePageTitle('Attendance')
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const can = useCan('attendance')
  const canViewStudents = useCan('students').view
  const queryClient = useQueryClient()
  const {
    selectedDate,
    classFilter,
    statusFilter,
    search,
    sort,
    order,
    page,
    pendingChanges,
    setSelectedDate,
    setClassFilter,
    setStatusFilter,
    setSearch,
    setSort,
    setPage,
    setPending,
    setPendingForMany,
    dropPending,
    clearPending,
  } = useAttendanceStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const today = format(new Date(), 'yyyy-MM-dd')

  // Another teacher's save on this day refetches the register; unsaved marks stay on top
  useAttendanceRealtime(selectedDate)

  // A new day or class drops unsaved marks, so ask first
  const [pendingSwitch, setPendingSwitch] = useState<(() => void) | null>(null)
  const guarded = (action: () => void) => {
    if (pendingChanges.size > 0) setPendingSwitch(() => action)
    else action()
  }
  const [printRows, setPrintRows] = useState<SheetRow[] | null>(null)

  // Closing the tab with unsaved marks asks the browser to confirm
  useEffect(() => {
    if (pendingChanges.size === 0) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pendingChanges.size])

  const { data: classesData } = useQuery({
    queryKey: ['classes', { page: 1, limit: 100, status: 'active' }],
    queryFn: () => classesApi.getAll({ page: 1, limit: 100, status: 'active' }),
  })

  const filters = {
    date: selectedDate,
    class_id: classFilter,
    status: statusFilter,
    search,
    sort,
    order,
  }

  // Keyed under ['attendance', date] so the Realtime hook's invalidation reaches it
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['attendance', selectedDate, { page, limit, ...filters }],
    queryFn: () => attendanceApi.getSheet({ page, limit, ...filters }).then(toSheet),
    placeholderData: (prev) => prev,
  })
  const rows = data?.data ?? []
  const meta = data?.meta

  const fetchSheet = (status: string) =>
    fetchAllPages((p, l) =>
      attendanceApi.getSheet({ ...filters, status, page: p, limit: l }).then(toSheet)
    )
  const fetchAll = () => fetchSheet(statusFilter)

  const saveMutation = useMutation({
    mutationFn: async () => {
      const marks = toMarks(selectedDate, pendingChanges)
      let saved = 0
      for (const group of chunk(marks, BULK_LIMIT)) {
        saved += (await attendanceApi.bulkMark(group)).updated
      }
      return { saved, ids: marks.map((m) => m.student_id) }
    },
    onSuccess: ({ saved, ids }) => {
      dropPending(ids)
      toast.success(saved === 1 ? 'Attendance saved' : `${saved} marks saved`)
    },
    onError: () => toast.error('Failed to save attendance. Please try again.'),
    onSettled: () => {
      queryClient.invalidateQueries({ predicate: (q) => isAttendanceKey(q.queryKey) })
    },
  })

  // Every child in the class (and search) with no mark yet, on any page, becomes present
  const markRestMutation = useMutation({
    mutationFn: () => fetchSheet('unmarked'),
    onSuccess: (unmarked) => {
      const ids = unmarked.map((r) => r.id).filter((id) => !pendingChanges.has(id))
      if (ids.length === 0) {
        toast.success('Everyone is already marked')
        return
      }
      setPendingForMany(ids, { status: 'present' })
    },
    onError: () => toast.error('Failed to load the register. Please try again.'),
  })

  const printMutation = useMutation({
    mutationFn: fetchAll,
    onSuccess: setPrintRows,
    onError: () => toast.error('Failed to load the register. Please try again.'),
  })

  const onCellChange = useCallback(
    (row: SheetRow, change: PendingMark) => setPending(row.id, change),
    [setPending]
  )
  const columns = useAttendanceColumns({
    canEdit: can.edit,
    profileLinks: canViewStudents,
    pending: pendingChanges,
    onChange: onCellChange,
  })

  const classOptions = useMemo(
    () => [
      { value: '', label: t('all') },
      ...(classesData?.data ?? []).map((c: ClassRoom) => ({ value: c.id, label: c.name })),
    ],
    [classesData, t]
  )
  const statusOptions = STATUSES.map((s) => ({ value: s.value, label: t(s.label) }))
  const className = classOptions.find((c) => c.value === classFilter && c.value)?.label ?? ''
  const dayLabel = formatShortDate(selectedDate, lang)
  const unsaved = pendingChanges.size

  const actions = (row: SheetRow, variant: 'table' | 'menu') => (
    <AttendanceRowActions
      row={row}
      variant={variant}
      profileLink={canViewStudents}
      onUndo={pendingChanges.has(row.id) ? (r) => dropPending([r.id]) : undefined}
    />
  )

  const saveButton = (
    <button
      type="button"
      onClick={() => saveMutation.mutate()}
      disabled={unsaved === 0 || saveMutation.isPending}
      className={`${primaryButton} flex-1 md:flex-none disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      <Save size={16} />
      {saveMutation.isPending
        ? t('sheetSaving')
        : unsaved > 0
          ? t('sheetSaveCount', { n: unsaved })
          : t('sheetAllSaved')}
    </button>
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('attendance')}
        subtitle={
          meta ? `${dayLabel}, ${t('sheetChildrenCount', { n: meta.total })}` : t('loading')
        }
        actions={
          can.edit ? (
            <>
              <button
                type="button"
                onClick={() => markRestMutation.mutate()}
                disabled={markRestMutation.isPending}
                className={`${secondaryButton} flex-1 md:flex-none`}
              >
                <CheckCheck size={16} />
                {markRestMutation.isPending ? t('attPreparing') : t('attMarkRest')}
              </button>
              {saveButton}
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-wash-butter text-ink-butter px-3 py-1.5 text-xs font-extrabold">
              <Eye size={14} />
              {t('viewOnly')}
            </span>
          )
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={rows}
        isLoading={isLoading}
        isFetching={isFetching}
        sort={{ key: sort, order }}
        onSortChange={(s) => setSort(s.key, s.order)}
        page={page}
        totalPages={meta?.totalPages ?? 0}
        total={meta?.total ?? 0}
        limit={limit}
        limitOptions={[20, 50, 100]}
        onPageChange={setPage}
        selectionKey={JSON.stringify(filters)}
        rowClassName={(r) => (pendingChanges.has(r.id) ? 'bg-wash-peach/40' : '')}
        tabs={
          <StatusTabs
            tabs={[
              { value: '', label: t('all') },
              { value: 'unmarked', label: t('notMarked') },
              ...statusOptions,
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
            count={meta?.total}
          />
        }
        filters={
          <>
            <DayStepper
              className="w-full md:w-auto"
              value={selectedDate}
              max={today}
              onChange={(d) => guarded(() => setSelectedDate(d))}
            />
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('class')}
              value={classFilter}
              onChange={(v) => guarded(() => setClassFilter(v))}
              options={classOptions}
            />
            <div className="w-full md:w-56">
              <SearchBar
                compact
                value={search}
                onChange={setSearch}
                placeholder={t('sheetSearch')}
              />
            </div>
          </>
        }
        toolbarActions={
          <button
            type="button"
            onClick={() => printMutation.mutate()}
            disabled={printMutation.isPending}
            aria-label={t('printAttendance')}
            className={`${toolButton} max-md:px-2.5`}
          >
            <Printer size={16} />
            <span className="hidden md:inline">
              {printMutation.isPending ? t('attPreparing') : t('printAttendance')}
            </span>
          </button>
        }
        rowActions={(r) => actions(r, 'table')}
        mobileRow={(r) => (
          <AttendanceMobileRow
            row={r}
            pending={pendingChanges.get(r.id)}
            onChange={(change) => setPending(r.id, change)}
            canEdit={can.edit}
            profileLink={canViewStudents}
          />
        )}
        mobileActions={(r) => actions(r, 'menu')}
        emptyState={
          <EmptyState
            icon={CalendarCheck}
            title={t('attNoChildren')}
            subtitle={search ? t('noResultsFor', { q: search }) : ''}
          />
        }
        footer={
          unsaved > 0 && can.edit ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-bold text-ink-peach">
                {t('sheetUnsavedNote', { n: unsaved })}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={clearPending}
                  className={`${secondaryButton} flex-1 sm:flex-none`}
                >
                  {t('sheetDiscard')}
                </button>
                {saveButton}
              </div>
            </div>
          ) : undefined
        }
        fetchAll={fetchAll}
        exportName={`attendance-${selectedDate}`}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={ListChecks}
                  label={t('attMarkAs')}
                  options={statusOptions}
                  onSelect={async (value) => {
                    if (!isStatus(value)) return
                    const ids = await getIds()
                    clear()
                    setPendingForMany(ids, { status: value })
                  }}
                />
              )
            : undefined
        }
      />

      <DiscardDialog
        show={!!pendingSwitch}
        onConfirm={() => {
          pendingSwitch?.()
          setPendingSwitch(null)
        }}
        onCancel={() => setPendingSwitch(null)}
      />
      {printRows && (
        <AttendancePrintView
          rows={printRows}
          selectedDate={selectedDate}
          className={className}
          onClose={() => setPrintRows(null)}
        />
      )}
    </div>
  )
}
