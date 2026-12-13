import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Megaphone, Pin, Plus } from 'lucide-react'
import { announcementsApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useAnnouncementsStore } from '@/store/announcementsStore'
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
import { BulkMenu } from '@/components/ui/data-table/BulkMenu'
import type { Announcement } from '@/types'
import { useAnnouncementColumns } from './useAnnouncementColumns'
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY,
  announcementToday,
  isAnnouncementExpired,
} from './announcementMeta'
import { AnnouncementMobileRow } from './components/AnnouncementMobileRow'
import { AnnouncementRowActions } from './components/AnnouncementRowActions'

const TABLE_ID = 'announcements'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function AnnouncementsPage() {
  usePageTitle('Announcements')
  const t = useT()
  const can = useCan('announcements')
  const queryClient = useQueryClient()
  const {
    page,
    search,
    categoryFilter,
    stateFilter,
    sort,
    order,
    setPage,
    setSearch,
    setCategoryFilter,
    setStateFilter,
    setSort,
  } = useAnnouncementsStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)
  const today = announcementToday()

  const [deleting, setDeleting] = useState<Announcement | null>(null)

  const filters = { search, category: categoryFilter, state: stateFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['announcements', { page, limit, ...filters }],
    queryFn: () => announcementsApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const announcements = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = {
        page: page + 1,
        limit,
        search,
        category: categoryFilter,
        state: stateFilter,
        sort,
        order,
      }
      queryClient.prefetchQuery({
        queryKey: ['announcements', next],
        queryFn: () => announcementsApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, categoryFilter, stateFilter, sort, order, queryClient])

  const { mutate: setPinned } = useMutation({
    mutationFn: async ({ ids, pinned }: { ids: string[]; pinned: boolean }) => {
      if (ids.length === 1) {
        await announcementsApi.update(ids[0], { is_pinned: pinned })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await announcementsApi.bulkPin(group, pinned)).updated
      }
      return updated
    },
    onSuccess: (updated, { pinned }) => {
      if (updated === 1) toast.success(pinned ? 'Announcement pinned' : 'Announcement unpinned')
      else toast.success(`${updated} announcements ${pinned ? 'pinned' : 'unpinned'}`)
    },
    onError: () => {
      toast.error('Failed to update announcements. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['announcements-public'] })
    },
  })

  const togglePin = useCallback(
    (a: Announcement) => setPinned({ ids: [a.id], pinned: !a.is_pinned }),
    [setPinned]
  )
  const columns = useAnnouncementColumns({
    canEdit: can.edit,
    onTogglePin: can.edit ? togglePin : undefined,
    today,
  })

  const remove = useOptimisticRemove({
    queryKey: ['announcements'],
    remove: async (ids) => {
      if (ids.length === 1) return announcementsApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await announcementsApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Announcement removed' : `${n} announcements removed`),
    errorMessage: 'Failed to remove announcements. Please try again.',
    alsoInvalidate: [['announcements-public']],
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => announcementsApi.getAll({ ...filters, page: p, limit: l }))

  const hasFilters = Boolean(search || categoryFilter)
  const hasActions = can.edit || can.delete

  const actions = (a: Announcement, variant: 'table' | 'menu') => (
    <AnnouncementRowActions
      announcement={a}
      variant={variant}
      canEdit={can.edit}
      onTogglePin={can.edit ? togglePin : undefined}
      onDelete={can.delete ? setDeleting : undefined}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        group={t('content')}
        title={t('announcements')}
        subtitle={meta ? t('announcementsTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link to="/admin/announcements/new" className={`${primaryButton} flex-1 md:flex-none`}>
              <Plus size={16} />
              {t('newAnnouncement')}
            </Link>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={announcements}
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
        // Past its end date: no longer on the website or in the portal
        rowClassName={(a) => (isAnnouncementExpired(a.expires_at, today) ? 'opacity-60' : '')}
        tabs={
          <StatusTabs
            tabs={[
              { value: '', label: t('all') },
              { value: 'live', label: t('announcementLive') },
              { value: 'expired', label: t('expiredBadge') },
            ]}
            value={stateFilter}
            onChange={setStateFilter}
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
                placeholder={t('searchAnnouncements')}
              />
            </div>
            <FilterSelect
              className="flex-1 md:flex-none"
              label={t('category')}
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: '', label: t('all') },
                ...ANNOUNCEMENT_CATEGORIES.map((c) => ({
                  value: c,
                  label: t(ANNOUNCEMENT_CATEGORY[c].label),
                })),
              ]}
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setCategoryFilter('')
                }}
                className="h-9 px-2 text-xs font-extrabold text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
              >
                {t('clearFilters')}
              </button>
            )}
          </>
        }
        rowActions={hasActions ? (a) => actions(a, 'table') : undefined}
        mobileRow={(a) => (
          <AnnouncementMobileRow announcement={a} canEdit={can.edit} today={today} />
        )}
        mobileActions={hasActions ? (a) => actions(a, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={Megaphone}
            title={t('noAnnouncementsFound')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : can.create && !categoryFilter && !stateFilter
                  ? t('addFirstAnnouncement')
                  : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="announcements"
        onBulkDelete={can.delete ? (ids) => remove.mutate(ids) : undefined}
        bulkActions={
          can.edit
            ? ({ getIds, clear }) => (
                <BulkMenu
                  icon={Pin}
                  label={t('announcementPinMenu')}
                  options={[
                    { value: 'pin', label: t('announcementPin') },
                    { value: 'unpin', label: t('announcementUnpin') },
                  ]}
                  onSelect={async (value) => {
                    const ids = await getIds()
                    clear()
                    setPinned({ ids, pinned: value === 'pin' })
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
