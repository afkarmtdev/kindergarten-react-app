import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { ClipboardList, Eraser, Eye, Save, Smile, Utensils } from 'lucide-react'
import { classesApi, dailyReportsApi, type PaginatedResponse } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { formatShortDate } from '@/lib/utils'
import { useDailyReportsStore, type PendingChange } from '@/store/dailyReportsStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useCan } from '@/hooks/useAccess'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { bulkButton, primaryButton, secondaryButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import { DayStepper } from '@/components/ui/data-table/DayStepper'
import type { ClassRoom } from '@/types'
import { useDailyReportColumns } from './useDailyReportColumns'
import { MEALS, MOODS, type SheetRow } from './reportMeta'
import { DailyReportMobileRow } from './components/DailyReportMobileRow'
import { DailyReportRowActions } from './components/DailyReportRowActions'

const TABLE_ID = 'daily-reports'
const DEFAULT_LIMIT = 50
const BULK_LIMIT = 100

type ApiRow = Omit<SheetRow, 'id'>

/** The API pairs each child with their report; the table keys rows on the child */
const toSheet = (res: PaginatedResponse<ApiRow>): PaginatedResponse<SheetRow> => ({
  ...res,
  data: res.data.map((r) => ({ ...r, id: r.student.id })),
})

/** /admin/daily-reports: one day's sheet, a row per active child, edited in place */
export function DailyReportsPage() {
  usePageTitle('Daily Reports')
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const can = useCan('daily_reports')
  const canViewStudents = useCan('students').view
  const queryClient = useQueryClient()
  const {
    selectedDate,
    classFilter,
    filledFilter,
    search,
    sort,
    order,
    page,
    pendingChanges,
    setSelectedDate,
    setClassFilter,
    setFilledFilter,
    setSearch,
    setSort,
    setPage,
    setPendingChange,
    setPendingForMany,
    dropPending,
    clearPendingChanges,
  } = useDailyReportsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const today = format(new Date(), 'yyyy-MM-dd')

  // A new day or class drops unsaved edits, so ask first
  const [pendingSwitch, setPendingSwitch] = useState<(() => void) | null>(null)
  const guarded = (action: () => void) => {
    if (pendingChanges.size > 0) setPendingSwitch(() => action)
    else action()
  }
  // Clearing: one child from its row, or the ticked children from the bulk bar
  const [clearing, setClearing] = useState<{ ids: string[]; label: string } | null>(null)

  // Closing the tab with unsaved edits asks the browser to confirm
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
    filled: filledFilter,
    search,
    sort,
    order,
  }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['daily-reports', { page, limit, ...filters }],
    queryFn: () => dailyReportsApi.getByDate({ page, limit, ...filters }).then(toSheet),
    placeholderData: (prev) => prev,
  })
  const rows = data?.data ?? []
  const meta = data?.meta

  const saveMutation = useMutation({
    mutationFn: async () => {
      const entries = [...pendingChanges.entries()].map(([student_id, change]) => ({
        student_id,
        ...change,
      }))
      let saved = 0
      for (const group of chunk(entries, BULK_LIMIT)) {
        saved += (await dailyReportsApi.bulkUpsert(selectedDate, group)).updated
      }
      return saved
    },
    onSuccess: (saved) => {
      clearPendingChanges()
      toast.success(saved === 1 ? 'Report saved' : `${saved} reports saved`)
    },
    onError: () => toast.error('Failed to save reports. Please try again.'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-reports'] })
    },
  })

  const clearMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      let cleared = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        cleared += (await dailyReportsApi.bulkDelete(selectedDate, group)).updated
      }
      return { cleared, ids }
    },
    onSuccess: ({ cleared, ids }) => {
      dropPending(ids)
      toast.success(cleared === 1 ? 'Report cleared' : `${cleared} reports cleared`)
    },
    onError: () => toast.error('Failed to clear reports. Please try again.'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['daily-reports'] })
    },
  })

  const onCellChange = useCallback(
    (row: SheetRow, change: PendingChange) => setPendingChange(row.id, change),
    [setPendingChange]
  )
  const columns = useDailyReportColumns({
    canEdit: can.edit,
    profileLinks: canViewStudents,
    pending: pendingChanges,
    onChange: onCellChange,
  })

  const fetchAll = () =>
    fetchAllPages((p, l) =>
      dailyReportsApi.getByDate({ ...filters, page: p, limit: l }).then(toSheet)
    )

  const classOptions = useMemo(
    () => [
      { value: '', label: t('all') },
      ...(classesData?.data ?? []).map((c: ClassRoom) => ({ value: c.id, label: c.name })),
    ],
    [classesData, t]
  )
  const moodOptions = MOODS.map((m) => ({ value: m.value, label: t(m.label) }))
  const mealOptions = MEALS.map((m) => ({ value: m.value, label: t(m.label) }))
  const dayLabel = formatShortDate(selectedDate, lang)
  const unsaved = pendingChanges.size

  const actions = (row: SheetRow, variant: 'table' | 'menu') => (
    <DailyReportRowActions
      row={row}
      variant={variant}
      profileLink={canViewStudents}
      onUndo={pendingChanges.has(row.id) ? (r) => dropPending([r.id]) : undefined}
      onClear={
        row.report && can.delete
          ? (r) => setClearing({ ids: [r.id], label: `${r.student.full_name}, ${dayLabel}` })
          : undefined
      }
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('dailyReports')}
        subtitle={
          meta ? `${dayLabel}, ${t('sheetChildrenCount', { n: meta.total })}` : t('loading')
        }
        actions={
          can.edit ? (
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
              { value: 'empty', label: t('reportStateEmpty') },
              { value: 'filled', label: t('reportFilledTab') },
            ]}
            value={filledFilter}
            onChange={setFilledFilter}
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
        rowActions={(r) => actions(r, 'table')}
        mobileRow={(r) => (
          <DailyReportMobileRow
            row={r}
            pending={pendingChanges.get(r.id)}
            onChange={(change) => setPendingChange(r.id, change)}
            canEdit={can.edit}
            profileLink={canViewStudents}
          />
        )}
        mobileActions={(r) => actions(r, 'menu')}
        emptyState={
          <EmptyState
            icon={ClipboardList}
            title={t('reportNoChildren')}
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
                  onClick={clearPendingChanges}
                  className={`${secondaryButton} flex-1 sm:flex-none`}
                >
                  {t('sheetDiscard')}
                </button>
                <button
                  type="button"
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                  className={`${primaryButton} flex-1 sm:flex-none disabled:opacity-60`}
                >
                  <Save size={16} />
                  {t('sheetSaveCount', { n: unsaved })}
                </button>
              </div>
            </div>
          ) : undefined
        }
        fetchAll={fetchAll}
        exportName={`daily-reports-${selectedDate}`}
        bulkActions={
          can.edit || can.delete
            ? ({ getIds, clear }) => (
                <>
                  {can.edit && (
                    <>
                      <BulkMenu
                        icon={Smile}
                        label={t('reportSetMood')}
                        options={moodOptions}
                        onSelect={async (value) => {
                          const mood = MOODS.find((m) => m.value === value)?.value
                          if (!mood) return
                          const ids = await getIds()
                          clear()
                          setPendingForMany(ids, { mood })
                        }}
                      />
                      <BulkMenu
                        icon={Utensils}
                        label={t('reportSetMeals')}
                        options={mealOptions}
                        onSelect={async (value) => {
                          const meals = MEALS.find((m) => m.value === value)?.value
                          if (!meals) return
                          const ids = await getIds()
                          clear()
                          setPendingForMany(ids, { meals_eaten: meals })
                        }}
                      />
                    </>
                  )}
                  {can.delete && (
                    <button
                      type="button"
                      className={`${bulkButton} text-red-300`}
                      onClick={async () => {
                        const ids = await getIds()
                        clear()
                        setClearing({
                          ids,
                          label: `${t('reportClearCount', { n: ids.length })}, ${dayLabel}`,
                        })
                      }}
                    >
                      <Eraser size={16} />
                      {t('reportClear')}
                    </button>
                  )}
                </>
              )
            : undefined
        }
      />

      <DeleteDialog
        show={!!clearing}
        itemName={clearing?.label}
        onConfirm={() => {
          const ids = clearing?.ids ?? []
          setClearing(null)
          if (ids.length) clearMutation.mutate(ids)
        }}
        onCancel={() => setClearing(null)}
      />
      <DiscardDialog
        show={!!pendingSwitch}
        onConfirm={() => {
          pendingSwitch?.()
          setPendingSwitch(null)
        }}
        onCancel={() => setPendingSwitch(null)}
      />
    </div>
  )
}
