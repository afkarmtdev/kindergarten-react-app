import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Camera, Eye, Plus } from 'lucide-react'
import { galleryApi } from '@/lib/api'
import { chunk } from '@/lib/chunk'
import { fetchAllPages } from '@/lib/fetchAllPages'
import { useGalleryStore } from '@/store/galleryStore'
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
import { PhotoLightbox } from '@/pages/landing/components/PhotoLightbox'
import type { GalleryItem } from '@/types'
import { useGalleryColumns } from './useGalleryColumns'
import { GalleryMobileRow } from './components/GalleryMobileRow'
import { GalleryRowActions } from './components/GalleryRowActions'

const TABLE_ID = 'gallery'
const DEFAULT_LIMIT = 20
const BULK_LIMIT = 100

export function GalleryPage() {
  usePageTitle('Gallery')
  const t = useT()
  const can = useCan('gallery')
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
  } = useGalleryStore()
  const limit = useTablePrefsStore((s) => s.limits[TABLE_ID] ?? DEFAULT_LIMIT)

  const [deleting, setDeleting] = useState<GalleryItem | null>(null)
  // The photo open in the lightbox; its arrows step through the rows on this page
  const [viewingId, setViewingId] = useState<string | null>(null)

  const filters = { search, visibility: visibilityFilter, sort, order }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['gallery', { page, limit, ...filters }],
    queryFn: () => galleryApi.getAll({ page, limit, ...filters }),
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
        queryKey: ['gallery', next],
        queryFn: () => galleryApi.getAll(next),
        staleTime: 30_000,
      })
    }
  }, [data, page, limit, search, visibilityFilter, sort, order, queryClient])

  const { mutate: setVisible } = useMutation({
    mutationFn: async ({ ids, visible }: { ids: string[]; visible: boolean }) => {
      if (ids.length === 1) {
        await galleryApi.update(ids[0], { is_visible: visible })
        return 1
      }
      let updated = 0
      for (const group of chunk(ids, BULK_LIMIT)) {
        updated += (await galleryApi.bulkVisibility(group, visible)).updated
      }
      return updated
    },
    onSuccess: (updated, { visible }) => {
      if (updated === 1) toast.success(visible ? 'Photo shown' : 'Photo hidden')
      else toast.success(`${updated} photos ${visible ? 'shown' : 'hidden'}`)
    },
    onError: () => {
      toast.error('Failed to update photos. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery'] })
      queryClient.invalidateQueries({ queryKey: ['gallery-public'] })
    },
  })

  const toggleVisible = useCallback(
    (r: GalleryItem) => setVisible({ ids: [r.id], visible: !r.is_visible }),
    [setVisible]
  )
  const openPhoto = useCallback((r: GalleryItem) => setViewingId(r.id), [])
  const columns = useGalleryColumns({
    canEdit: can.edit,
    onOpenPhoto: openPhoto,
    onToggleVisible: can.edit ? toggleVisible : undefined,
  })

  const viewingIndex = items.findIndex((r) => r.id === viewingId)

  const remove = useOptimisticRemove({
    queryKey: ['gallery'],
    remove: async (ids) => {
      if (ids.length === 1) return galleryApi.delete(ids[0])
      for (const group of chunk(ids, BULK_LIMIT)) await galleryApi.bulkDelete(group)
    },
    successMessage: (n) => (n === 1 ? 'Photo removed' : `${n} photos removed`),
    errorMessage: 'Failed to remove photos. Please try again.',
    alsoInvalidate: [['gallery-public']],
  })

  const fetchAll = () =>
    fetchAllPages((p, l) => galleryApi.getAll({ ...filters, page: p, limit: l }))

  const hasActions = can.edit || can.delete

  const actions = (r: GalleryItem, variant: 'table' | 'menu') => (
    <GalleryRowActions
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
        title={t('gallery')}
        subtitle={meta ? t('galleryTotal', { n: meta.total }) : t('loading')}
        actions={
          can.create ? (
            <Link to="/admin/gallery/new" className={`${primaryButton} flex-1 md:flex-none`}>
              <Plus size={16} />
              {t('newPhoto')}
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
              placeholder={t('searchGallery')}
            />
          </div>
        }
        rowActions={hasActions ? (r) => actions(r, 'table') : undefined}
        mobileRow={(r) => (
          <GalleryMobileRow item={r} canEdit={can.edit} onOpen={() => openPhoto(r)} />
        )}
        mobileActions={hasActions ? (r) => actions(r, 'menu') : undefined}
        emptyState={
          <EmptyState
            icon={Camera}
            title={t('noGalleryPhotos')}
            subtitle={
              search
                ? t('noResultsFor', { q: search })
                : can.create && !visibilityFilter
                  ? t('addFirstPhoto')
                  : ''
            }
          />
        }
        fetchAll={fetchAll}
        exportName="gallery"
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

      <PhotoLightbox
        urls={items.map((r) => r.photo_url)}
        index={viewingIndex === -1 ? null : viewingIndex}
        onClose={() => setViewingId(null)}
        onNavigate={(i) => setViewingId(items[i]?.id ?? null)}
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
