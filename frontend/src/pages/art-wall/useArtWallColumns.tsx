import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { VisibilityToggle } from '@/components/ui/data-table/VisibilityToggle'
import type { Column } from '@/components/ui/data-table/types'
import type { ArtWallItem } from '@/types'
import { ArtworkCaptionCell } from './components/ArtworkCaptionCell'
import { ArtistCell } from './components/ArtistCell'

interface Options {
  canEdit: boolean
  /** The role may open student profiles: the artist links there */
  canViewStudents: boolean
  /** Opens the row's artwork in the lightbox */
  onOpenPhoto: (item: ArtWallItem) => void
  /** Omitted when the role may not edit: the state shows as a plain marker */
  onToggleVisible?: (item: ArtWallItem) => void
}

/** Column definitions for the Art wall table. Sort keys match the backend whitelist. */
export function useArtWallColumns({
  canEdit,
  canViewStudents,
  onOpenPhoto,
  onToggleVisible,
}: Options): Column<ArtWallItem>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<ArtWallItem>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums whitespace-nowrap'
    const dash = <span className="text-gray-400 dark:text-gray-500">-</span>
    return [
      {
        id: 'artwork',
        header: t('artColumn'),
        sortKey: 'caption',
        hideable: false,
        wrap: true,
        width: 'max-w-md',
        csv: (r) => r.caption ?? '',
        cell: (r, { compact }) => (
          <ArtworkCaptionCell
            item={r}
            onOpen={() => onOpenPhoto(r)}
            to={canEdit ? `/admin/art-wall/${r.id}/edit` : undefined}
            compact={compact}
          />
        ),
      },
      {
        id: 'artist',
        header: t('artistName'),
        sortKey: 'student_name',
        csv: (r) => r.student_name ?? '',
        cell: (r) => <ArtistCell item={r} canViewStudents={canViewStudents} />,
      },
      {
        id: 'drawn',
        header: t('artDrawnOn'),
        sortKey: 'artwork_date',
        csv: (r) => r.artwork_date ?? '',
        cell: (r) =>
          r.artwork_date ? (
            <span className={muted}>{formatShortDate(r.artwork_date, lang)}</span>
          ) : (
            dash
          ),
      },
      {
        id: 'order',
        header: t('artOrder'),
        headerCell: t('artOrderShort'),
        sortKey: 'display_order',
        align: 'center',
        csv: (r) => String(r.display_order),
        cell: (r) => <span className={muted}>{r.display_order}</span>,
      },
      {
        id: 'shown',
        header: t('artVisible'),
        headerCell: t('visibilityShown'),
        sortKey: 'is_visible',
        align: 'center',
        csv: (r) => (r.is_visible ? 'yes' : 'no'),
        cell: (r) => (
          <VisibilityToggle
            visible={r.is_visible}
            name={r.caption || t('artColumn')}
            onToggle={onToggleVisible ? () => onToggleVisible(r) : undefined}
          />
        ),
      },
      {
        id: 'added',
        header: t('artAdded'),
        sortKey: 'created_at',
        csv: (r) => r.created_at,
        cell: (r) => <span className={muted}>{formatShortDate(r.created_at, lang)}</span>,
      },
      {
        id: 'tilt',
        header: t('artTilt'),
        defaultHidden: true,
        align: 'center',
        csv: (r) => (r.tilt_angle === null ? 'auto' : String(r.tilt_angle)),
        cell: (r) => (
          <span className={muted}>
            {r.tilt_angle === null ? t('artTiltAuto') : `${r.tilt_angle}°`}
          </span>
        ),
      },
      {
        id: 'link',
        header: t('artPhotoLink'),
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
  }, [t, lang, canEdit, canViewStudents, onOpenPhoto, onToggleVisible])
}
