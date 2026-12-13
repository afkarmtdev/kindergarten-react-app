import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, Plus, Quote } from 'lucide-react'
import { testimonialsApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useTestimonialsStore } from '@/store/testimonialsStore'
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
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import type { Testimonial } from '@/types'
import { useTestimonialColumns } from './useTestimonialColumns'
import { TestimonialMobileRow } from './components/TestimonialMobileRow'
import { TestimonialRowActions } from './components/TestimonialRowActions'

const TABLE_ID = 'testimonials'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function TestimonialsPage() {
  usePageTitle('Testimonials')
  const t = useT()
  const can = useCan('testimonials')
  const queryClient = useQueryClient()
  const {
    page,
    search,
    visibilityFilter,
    sort,
    order,
    setPage,
    setSearch,
    setVisibilityFilter,
    setSort,
  } = useTestimonialsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  const [deleting, setDeleting] = useState<Testimonial | null>(null)

  const filters = { search, visibility: visibilityFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['testimonials', { page, limit, ...filters }],
    queryFn: () => testimonialsApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const testimonials = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = { page: page + 1, limit, search, visibility: visibilityFilter, sort, order }
      queryClient.prefetchQuery({
        queryKey: ['testimonials', next],
        queryFn: () => testimonialsApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, visibilityFilter, sort, order, queryClient])

  const { mutate: setVisible } = useMutation({
    mutationFn: async ({ ids, visible }: { ids: string[]; visible: boolean }) => {
      if (ids.length === 1) {
        await testimonialsApi.update(ids[0], { is_visible: visible })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await testimonialsApi.bulkVisibility(group, visible)).updated
      }
      return updated
    },
    onSuccess: (updated, { visible }) => {
      if (updated === 1) toast.success(visible ? 'Testimonial shown' : 'Testimonial hidden')
      else toast.success(`${updated} testimonials ${visible ? 'shown' : 'hidden'}`)
    },
    onError: () => {
      toast.error('Failed to update testimonials. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials'] })
      queryClient.invalidateQueries({ queryKey: ['testimonials-public'] })
    },
  })

  const toggleVisible = useCallback(
    (r: Testimonial) => setVisible({ ids: [r.id], visible: !r.is_visible }),
    [setVisible]
  )
  const columns = useTestimonialColumns({
    canEdit: can.edit,
    onToggleVisible: can.edit ? toggleVisible : undefined,
  })

  const remove = useOptimisticRemove({
    queryKey: ['testimonials'],
    remove: async (ids) => {
      if (ids.length === 1) return testimonialsApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await testimonialsApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Testimonial removed' : `${n} testimonials removed`),
    errorMessage: 'Failed to remove testimonials. Please try again.',
    alsoInvalidate: [['testimonials-public']],
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => testimonialsApi.getAll({ ...filters, page: p, limit: l }))

  const hasActions = can.edit || can.delete

  const actions = (r: Testimonial, variant: 'table' | 'menu') => (
    <TestimonialRowActions
      testimonial={r}
      variant={variant}
      canEdit={can.edit}
      onToggleVisible={can.edit ? toggleVisible : undefined}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('content')}
        title={t('testimonials')}
        subtitle={meta ? t('testimonialsTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link to="/admin/testimonials/new" className={`${primaryButton} flex-1 md:flex-none`}>
              <Plus size={16} />
              {t('newTestimonial')}
            </Link>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={testimonials}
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
        // Hidden from the website
        rowClassName={(r) => (r.is_visible ? '' : 'opacity-60')}
        tabs={
          <StatusTabs
            tabs={[
              { value: '', label: t('all') },
              { value: 'shown', label: t('visibilityShown') },
              { value: 'hidden', label: t('visibilityHidden') },
            ]}
            value={visibilityFilter}
            onChange={setVisibilityFilter}
            count={meta?.total}
          />
        }
        filters={
          <div className="w-full md:w-72">
            <SearchBar
              compact
              value={search}
              onChange={setSearch}
              placeholder={t('searchTestimonials')}
            />
          </div>
        }
        rowActions={hasActions ? (r) => actions(r, 'table') : undefined}
        mobileRow={(r) => <TestimonialMobileRow testimonial={r} canEdit={can.edit} />}
        mobileActions={hasActions ? (r) => actions(r, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={Quote}
            title={t('noTestimonialsFound')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : can.create && !visibilityFilter
                  ? t('addFirstTestimonial')
                  : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="testimonials"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={Eye}
                  label={t('visibilityMenu')}
                  options={[
                    { value: 'show', label: t('visibilityShow') },
                    { value: 'hide', label: t('visibilityHide') },
                  ]}
                  onSelect={async (value) => {
                    const ids = await getIds()
                    clear()
                    setVisible({ ids, visible: value === 'show' })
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
