import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Wallet, Zap } from 'lucide-react'
import { classesApi, feesApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useFeesStore } from '@/store/feesStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useTablePrefsStore } from '@/store/tablePrefsStore'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useOptimisticRemove } from '@/hooks/useOptimisticRemove'
import { useCan } from '@/hooks/useAccess'
import { SearchBar } from '@/components/ui/SearchBar'
import { EmptyState } from '@/components/ui/Skeletons'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton, secondaryButton, toolButton } from '@/components/ui/styles'
import { DataTable } from '@/components/ui/data-table/DataTable'
import { FilterSelect } from '@/components/ui/data-table/FilterSelect'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { GenerateFeesModal } from '@/components/admin/GenerateFeesModal'
import { RecordPaymentModal } from '@/components/admin/RecordPaymentModal'
import { ReceiptView } from '@/components/admin/ReceiptView'
import { FeeInvoice } from '@/components/admin/FeeInvoice'
import { EnrollmentLetterView } from '@/components/admin/EnrollmentLetterView'
import { MonthlyCollectionReport } from '@/components/admin/MonthlyCollectionReport'
import type { FeeRecord } from '@/types'
import { useFeeColumns } from './useFeeColumns'
import { FEE_STATUS, FEE_STATUSES } from './feeStatus'
import { formatRM } from './constants'
import { ClassCollectionSheet } from './components/ClassCollectionSheet'
import { FeeMobileRow } from './components/FeeMobileRow'
import { FeeProofDialog } from './components/FeeProofDialog'
import { FeeReportsMenu } from './components/FeeReportsMenu'
import { FeeRowActions, type FeeRowHandlers } from './components/FeeRowActions'

const TABLE_ID = 'fees'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function FeesPage() {
  usePageTitle('Fees')
  const t = useT()
  const can = useCan('fees')
  const queryClient = useQueryClient()
  const {
    page,
    search,
    statusFilter,
    monthFilter,
    classFilter,
    sort,
    order,
    setPage,
    setSearch,
    setStatusFilter,
    setMonthFilter,
    setClassFilter,
    setSort,
  } = useFeesStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const lang = useSettingsStore((s) => s.lang)

  const [generateOpen, setGenerateOpen] = useState(false)
  const [deleting, setDeleting] = useState<FeeRecord | null>(null)
  const [paying, setPaying] = useState<FeeRecord | null>(null)
  const [receipt, setReceipt] = useState<{ record: FeeRecord; amount: number } | null>(null)
  const [invoice, setInvoice] = useState<FeeRecord | null>(null)
  const [overdue, setOverdue] = useState<FeeRecord | null>(null)
  const [enrolment, setEnrolment] = useState<FeeRecord | null>(null)
  const [proof, setProof] = useState<FeeRecord | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [monthlyOpen, setMonthlyOpen] = useState(false)

  const viewProof = useCallback((record: FeeRecord) => setProof(record), [])
  const columns = useFeeColumns(viewProof)

  const filters = {
    search,
    status: statusFilter,
    month: monthFilter,
    class_id: classFilter,
    sort,
    order,
  }

  const { data: classesData } = useQuery({
    queryKey: ['classes', { page: 1, search: '', status: 'active' }],
    queryFn: () => classesApi.getAll({ limit: 50, status: 'active' }),
    staleTime: 60_000,
  })
  const classes = classesData?.data ?? []

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['fees', { page, limit, ...filters }],
    queryFn: () => feesApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const records = data?.data ?? []
  const meta = data?.meta

  // Totals of everything due in the month, whatever the other filters say
  const { data: summary } = useQuery({
    queryKey: ['fees', 'summary', monthFilter],
    queryFn: () => feesApi.getSummary(monthFilter),
    enabled: !!monthFilter,
    staleTime: 30_000,
  })

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = {
        page: page + 1,
        limit,
        search,
        status: statusFilter,
        month: monthFilter,
        class_id: classFilter,
        sort,
        order,
      }
      queryClient.prefetchQuery({
        queryKey: ['fees', next],
        queryFn: () => feesApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, statusFilter, monthFilter, classFilter, sort, order, queryClient])

  const remove = useOptimisticRemove({
    queryKey: ['fees'],
    remove: async (ids) => {
      if (ids.length === 1) return feesApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await feesApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Fee record removed' : `${n} fee records removed`),
    errorMessage: 'Failed to remove fee records. Please try again.',
  })

  const fetchAll = () => fetchAllPages((p, l) => feesApi.getAll({ ...filters, page: p, limit: l }))

  const handlers: FeeRowHandlers = {
    onPay: can.edit ? setPaying : undefined,
    onDelete: can.delete ? setDeleting : undefined,
    onReceipt: (r) => setReceipt({ record: r, amount: Number(r.amount_paid) }),
    onInvoice: setInvoice,
    onOverdue: setOverdue,
    onEnrolment: setEnrolment,
    onProof: setProof,
  }

  const hasFilters = Boolean(search || classFilter || statusFilter)
  const monthLabel = monthFilter
    ? new Date(`${monthFilter}-01T00:00:00`).toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', {
        month: 'long',
        year: 'numeric',
      })
    : ''

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('finance')}
        title={t('fees')}
        subtitle={meta ? t('feesTotal', { n: meta.total }) : t('loading')}
        actions={
          <>
            <FeeReportsMenu
              className="flex-1 md:flex-none"
              onCollectionSheet={() => setSheetOpen(true)}
              onMonthlyReport={() => setMonthlyOpen(true)}
            />
            {can.create && (
              <>
                <button
                  type="button"
                  onClick={() => setGenerateOpen(true)}
                  className={`${secondaryButton} flex-1 md:flex-none`}
                >
                  <Zap size={16} />
                  {t('generateFees')}
                </button>
                <Link to="/admin/fees/new" className={`${primaryButton} basis-full md:basis-auto`}>
                  <Plus size={16} />
                  {t('newFee')}
                </Link>
              </>
            )}
          </>
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={records}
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
        // A record with money against it is never deleted, alone or in bulk
        isRowSelectable={can.delete ? (r) => r.status === 'unpaid' : undefined}
        tabs={
          <StatusTabs
            tabs={[
              { value: '', label: t('all') },
              ...FEE_STATUSES.map((s) => ({ value: s, label: t(FEE_STATUS[s].label) })),
            ]}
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
                placeholder={t('searchFees')}
              />
            </div>
            <label className={`${toolButton} flex-1 md:flex-none cursor-pointer`}>
              <span className="text-gray-500 dark:text-gray-400 font-semibold">
                {t('feeMonth')}
              </span>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="min-w-0 flex-1 bg-transparent font-bold text-gray-800 dark:text-gray-100 focus:outline-none dark:[color-scheme:dark]"
              />
            </label>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('class')}
              value={classFilter}
              onChange={setClassFilter}
              options={[
                { value: '', label: t('all') },
                ...classes.map((c) => ({ value: c.id, label: `${c.name} (${c.academic_year})` })),
              ]}
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="h-9 px-2 text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-ink-peach transition-colors"
              >
                {t('feeAllMonths')}
              </button>
            )}
          </>
        }
        rowActions={(r) => (
          <FeeRowActions record={r} canEdit={can.edit} variant="table" {...handlers} />
        )}
        mobileRow={(r) => <FeeMobileRow record={r} canEdit={can.edit} />}
        mobileActions={(r) => (
          <FeeRowActions record={r} canEdit={can.edit} variant="menu" {...handlers} />
        )}
        emptyState={
          <EmptyState
            icon={Wallet}
            title={t('noFeesFound')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : hasFilters || !can.create
                  ? ''
                  : t('addFirstFee')
            }
          />
        }
        footer={
          summary && monthFilter ? (
            <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 tabular-nums">
              <dt className="sr-only">{t('feeMonth')}</dt>
              <dd className="font-extrabold text-gray-900 dark:text-white">
                {t('feeMonthTotals', { month: monthLabel })}
              </dd>
              {(
                [
                  ['feeOwed', summary.total_owed, 'text-gray-900 dark:text-white'],
                  ['feePaid', summary.total_paid, 'text-ink-mint'],
                  ['feeBalance', summary.total_outstanding, 'text-red-600 dark:text-red-400'],
                ] as const
              ).map(([label, value, tone]) => (
                <div key={label} className="flex items-baseline gap-1.5">
                  <dt className="text-gray-500 dark:text-gray-400">{t(label)}</dt>
                  <dd className={`font-extrabold ${tone}`}>{formatRM(value)}</dd>
                </div>
              ))}
              <div className="flex items-baseline gap-1.5">
                <dt className="text-gray-500 dark:text-gray-400">{t('overdueCount')}</dt>
                <dd className="font-extrabold text-gray-900 dark:text-white">
                  {summary.overdue_count}
                </dd>
              </div>
            </dl>
          ) : undefined
        }
        fetchAll={fetchAll}
        exportName={monthFilter ? `fees-${monthFilter}` : 'fees'}
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
      />

      <DeleteDialog
        show={!!deleting}
        itemName={deleting?.description ?? deleting?.students?.full_name}
        onConfirm={() => {
          const id = deleting?.id
          setDeleting(null)
          if (id) remove.mutate([id])
        }}
        onCancel={() => setDeleting(null)}
      />
      {generateOpen && <GenerateFeesModal onClose={() => setGenerateOpen(false)} />}
      {paying && (
        <RecordPaymentModal
          record={paying}
          onClose={() => setPaying(null)}
          onPaymentDone={(updated) => {
            setPaying(null)
            setReceipt({ record: updated, amount: updated.this_payment })
          }}
        />
      )}
      {receipt && (
        <ReceiptView
          record={receipt.record}
          thisPayment={receipt.amount}
          onClose={() => setReceipt(null)}
        />
      )}
      {invoice && <FeeInvoice record={invoice} onClose={() => setInvoice(null)} />}
      {overdue && (
        <FeeInvoice record={overdue} variant="overdue-notice" onClose={() => setOverdue(null)} />
      )}
      {enrolment && <EnrollmentLetterView record={enrolment} onClose={() => setEnrolment(null)} />}
      {proof && <FeeProofDialog record={proof} onClose={() => setProof(null)} />}
      {sheetOpen && (
        <ClassCollectionSheet
          initialClass={classFilter}
          initialMonth={monthFilter}
          onClose={() => setSheetOpen(false)}
        />
      )}
      {monthlyOpen && (
        <MonthlyCollectionReport
          month={monthFilter || new Date().toISOString().slice(0, 7)}
          onClose={() => setMonthlyOpen(false)}
        />
      )}
    </div>
  )
}
