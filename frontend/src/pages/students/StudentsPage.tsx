import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, RefreshCw, Upload, User, UserPlus } from 'lucide-react'
import { classesApi, studentsApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useStudentsStore } from '@/store/studentsStore'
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
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import { BulkImportModal } from '@/components/admin/BulkImportModal'
import type { Student, StudentStatus } from '@/types'
import { useStudentColumns } from './useStudentColumns'
import { StudentMobileRow } from './components/StudentMobileRow'
import { StudentRowActions } from './components/StudentRowActions'
import { STUDENT_STATUS, STUDENT_STATUSES } from './studentStatus'

const TABLE_ID = 'students'
const DEFAULT_LIMIT = 12
const BULK_LIMIT = 100

export function StudentsPage() {
  usePageTitle('Students')
  const t = useT()
  const queryClient = useQueryClient()
  const {
    page,
    search,
    classFilter,
    genderFilter,
    statusFilter,
    sort,
    order,
    setPage,
    setSearch,
    setClassFilter,
    setGenderFilter,
    setStatusFilter,
    setSort,
  } = useStudentsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const columns = useStudentColumns()
  const can = useCan('students')

  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [deleting, setDeleting] = useState<Student | null>(null)

  const filters = {
    search,
    class_id: classFilter,
    gender: genderFilter,
    status: statusFilter,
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
    queryKey: ['students', { page, limit, ...filters }],
    queryFn: () => studentsApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const students = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = { page: page + 1, limit, search, class_id: classFilter, gender: genderFilter }
      queryClient.prefetchQuery({
        queryKey: ['students', { ...next, status: statusFilter, sort, order }],
        queryFn: () => studentsApi.getAll({ ...next, status: statusFilter, sort, order }),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, classFilter, genderFilter, statusFilter, sort, order, queryClient])

  const remove = useOptimisticRemove({
    queryKey: ['students'],
    remove: async (ids) => {
      if (ids.length === 1) return studentsApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await studentsApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Student removed' : `${n} students removed`),
    errorMessage: 'Failed to remove students. Please try again.',
  })

  const statusMutation = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: StudentStatus }) => {
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await studentsApi.bulkStatus(group, status)).updated
      }
      return updated
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      toast.success(`Status updated for ${updated} students`)
    },
    onError: () => {
      toast.error('Failed to update status. Please try again.')
    },
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => studentsApi.getAll({ ...filters, page: p, limit: l }))

  const statusOptions = STUDENT_STATUSES.map((s) => ({
    value: s,
    label: t(STUDENT_STATUS[s].label),
  }))
  const hasFilters = Boolean(search || classFilter || genderFilter)

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('people')}
        title={t('students')}
        subtitle={meta ? t('studentsTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <>
              <button
                type="button"
                onClick={() => setBulkModalOpen(true)}
                className={`${secondaryButton} flex-1 md:flex-none`}
              >
                <Upload size={16} />
                {t('importCsv')}
              </button>
              <Link to="/admin/students/new" className={`${secondaryButton} flex-1 md:flex-none`}>
                <Plus size={16} />
                {t('newStudent')}
              </Link>
              <Link
                to="/admin/students/enrol"
                className={`${primaryButton} w-full md:w-auto order-first md:order-none`}
              >
                <UserPlus size={16} />
                {t('enrolChild')}
              </Link>
            </>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={students}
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
                placeholder={t('searchStudents')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('class')}
              value={classFilter}
              onChange={setClassFilter}
              options={[
                { value: '', label: t('all') },
                ...classes.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('gender')}
              value={genderFilter}
              onChange={setGenderFilter}
              options={[
                { value: '', label: t('all') },
                { value: 'male', label: t('boys') },
                { value: 'female', label: t('girls') },
              ]}
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setClassFilter('')
                  setGenderFilter('')
                }}
                className="h-9 px-2 text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              >
                {t('clearFilters')}
              </button>
            )}
          </>
        }
        rowActions={(s) => (
          <StudentRowActions
            student={s}
            onDelete={can.delete ? setDeleting : undefined}
            canEdit={can.edit}
          />
        )}
        mobileRow={(s) => <StudentMobileRow student={s} />}
        emptyState={
          <EmptyState
            icon={User}
            title={t('noStudentsFound')}
            subtitle={search ? t('noResultsFor', { q: search }) : t('addFirstStudent')}
          />
        }
        fetchAll={fetchAll}
        exportName="students"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={RefreshCw}
                  label={t('tableChangeStatus')}
                  options={statusOptions}
                  onSelect={async (value) => {
                    const status = STUDENT_STATUSES.find((s) => s === value)
                    if (!status) return
                    const ids = await getIds()
                    clear()
                    statusMutation.mutate({ ids, status })
                  }}
                />
              )
            : undefined
        }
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
      <BulkImportModal open={bulkModalOpen} onClose={() => setBulkModalOpen(false)} />
    </div>
  )
}
