import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, Palette, Plus } from 'lucide-react'
import { artWallApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useArtWallStore } from '@/store/artWallStore'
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
import type { ArtWallItem } from '@/types'
import { useArtWallColumns } from './useArtWallColumns'
import { ArtworkLightbox } from './components/ArtworkLightbox'
import { ArtworkMobileRow } from './components/ArtworkMobileRow'
import { ArtworkRowActions } from './components/ArtworkRowActions'

const TABLE_ID = 'art-wall'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function ArtWallPage() {
  usePageTitle('Art Wall')
  const t = useT()
  const can = useCan('art_wall')
  const canStudents = useCan('students')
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
  } = useArtWallStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  const [deleting, setDeleting] = useState<ArtWallItem | null>(null)
  // The artwork open in the lightbox; its arrows step through the rows on this page
  const [viewingId, setViewingId] = useState<string | null>(null)

  const filters = { search, visibility: visibilityFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['art-wall', { page, limit, ...filters }],
    queryFn: () => artWallApi.getAll({ page, limit, ...filters }),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  })
  const items = data?.data ?? []
  const meta = data?.meta

  // Warm the next page so paging feels instant
  useEffect(() => {
    if (data && page < data.meta.totalPages) {
      const next = { page: page + 1, limit, search, visibility: visibilityFilter, sort, order }
      queryClient.prefetchQuery({
        queryKey: ['art-wall', next],
        queryFn: () => artWallApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, visibilityFilter, sort, order, queryClient])

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['art-wall'] })
    queryClient.invalidateQueries({ queryKey: ['art-wall-public'] })
    queryClient.invalidateQueries({ queryKey: ['art-wall-student'] })
  }

  const { mutate: setVisible } = useMutation({
    mutationFn: async ({ ids, visible }: { ids: string[]; visible: boolean }) => {
      if (ids.length === 1) {
        await artWallApi.update(ids[0], { is_visible: visible })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await artWallApi.bulkVisibility(group, visible)).updated
      }
      return updated
    },
    onSuccess: (updated, { visible }) => {
      if (updated === 1) toast.success(visible ? 'Artwork shown' : 'Artwork hidden')
      else toast.success(`${updated} artworks ${visible ? 'shown' : 'hidden'}`)
    },
    onError: () => {
      toast.error('Failed to update artwork. Please try again.')
    },
    onSettled: invalidateAll,
  })

  const toggleVisible = useCallback(
    (r: ArtWallItem) => setVisible({ ids: [r.id], visible: !r.is_visible }),
    [setVisible]
  )
  const openPhoto = useCallback((r: ArtWallItem) => setViewingId(r.id), [])
  const columns = useArtWallColumns({
    canEdit: can.edit,
    canViewStudents: canStudents.view,
    onOpenPhoto: openPhoto,
    onToggleVisible: can.edit ? toggleVisible : undefined,
  })

  const remove = useOptimisticRemove({
    queryKey: ['art-wall'],
    remove: async (ids) => {
      if (ids.length === 1) return artWallApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await artWallApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Artwork removed' : `${n} artworks removed`),
    errorMessage: 'Failed to remove artwork. Please try again.',
    alsoInvalidate: [['art-wall-public'], ['art-wall-student']],
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => artWallApi.getAll({ ...filters, page: p, limit: l }))

  const hasActions = can.edit || can.delete

  const actions = (r: ArtWallItem, variant: 'table' | 'menu') => (
    <ArtworkRowActions
      item={r}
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
        title={t('artWall')}
        subtitle={meta ? t('artTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link to="/admin/art-wall/new" className={`${primaryButton} flex-1 md:flex-none`}>
              <Plus size={16} />
              {t('newArtwork')}
            </Link>
          ) : undefined
        }
      />

      <DataTable
        tableId={TABLE_ID}
        columns={columns}
        rows={items}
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
              placeholder={t('searchArtwork')}
            />
          </div>
        }
        rowActions={hasActions ? (r) => actions(r, 'table') : undefined}
        mobileRow={(r) => (
          <ArtworkMobileRow item={r} canEdit={can.edit} onOpen={() => openPhoto(r)} />
        )}
        mobileActions={hasActions ? (r) => actions(r, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={Palette}
            title={t('noArtwork')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : can.create && !visibilityFilter
                  ? t('addFirstArtwork')
                  : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="art-wall"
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

      <ArtworkLightbox
        items={items}
        activeId={viewingId}
        onClose={() => setViewingId(null)}
        onNavigate={setViewingId}
      />
      <DeleteDialog
        show={!!deleting}
        itemName={deleting?.caption || undefined}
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
