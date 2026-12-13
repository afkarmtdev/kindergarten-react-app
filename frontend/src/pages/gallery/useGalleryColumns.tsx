import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { VisibilityToggle } from '@/components/ui/data-table/VisibilityToggle'
import type { Column } from '@/components/ui/data-table/types'
import type { GalleryItem } from '@/types'
import { GalleryCaptionCell } from './components/GalleryCaptionCell'

interface Options {
  canEdit: boolean
  /** Opens the row's photo in the lightbox */
  onOpenPhoto: (item: GalleryItem) => void
  /** Omitted when the role may not edit: the state shows as a plain marker */
  onToggleVisible?: (item: GalleryItem) => void
}

/** Column definitions for the Gallery table. Sort keys match the backend whitelist. */
export function useGalleryColumns({
  canEdit,
  onOpenPhoto,
  onToggleVisible,
}: Options): Column<GalleryItem>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<GalleryItem>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums whitespace-nowrap'
    return [
      {
        id: 'photo',
        header: t('photo'),
        sortKey: 'caption',
        hideable: false,
        wrap: true,
        width: 'max-w-md',
        csv: (r) => r.caption ?? '',
        cell: (r, { compact }) => (
          <GalleryCaptionCell
            item={r}
            onOpen={() => onOpenPhoto(r)}
            to={canEdit ? `/admin/gallery/${r.id}/edit` : undefined}
            compact={compact}
          />
        ),
      },
      {
        id: 'order',
        header: t('galleryOrder'),
        headerCell: t('galleryOrderShort'),
        sortKey: 'display_order',
        align: 'center',
        csv: (r) => String(r.display_order),
        cell: (r) => <span className={muted}>{r.display_order}</span>,
      },
      {
        id: 'shown',
        header: t('galleryVisible'),
        headerCell: t('visibilityShown'),
        sortKey: 'is_visible',
        align: 'center',
        csv: (r) => (r.is_visible ? 'yes' : 'no'),
        cell: (r) => (
          <VisibilityToggle
            visible={r.is_visible}
            name={r.caption || t('photo')}
            onToggle={onToggleVisible ? () => onToggleVisible(r) : undefined}
          />
        ),
      },
      {
        id: 'added',
        header: t('galleryAdded'),
        sortKey: 'created_at',
        csv: (r) => r.created_at,
        cell: (r) => <span className={muted}>{formatShortDate(r.created_at, lang)}</span>,
      },
      {
        id: 'link',
        header: t('galleryPhotoLink'),
        defaultHidden: true,
        csv: (r) => r.photo_url,
        cell: (r) => (
          <a
            href={r.photo_url}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-extrabold text-ink-sky hover:underline"
          >
            {t('tableView')}
          </a>
        ),
      },
    ]
  }, [t, lang, canEdit, onOpenPhoto, onToggleVisible])
}
