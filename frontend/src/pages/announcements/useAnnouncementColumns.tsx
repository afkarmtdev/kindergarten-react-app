import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { Announcement } from '@/types'
import { isAnnouncementExpired } from './announcementMeta'
import { AnnouncementTitleCell } from './components/AnnouncementTitleCell'
import { AnnouncementCategoryPill } from './components/AnnouncementCategoryPill'
import { AnnouncementPinToggle } from './components/AnnouncementPinToggle'

interface Options {
  canEdit: boolean
  /** Omitted when the role may not edit: the pin shows as a plain marker */
  onTogglePin?: (announcement: Announcement) => void
  /** YYYY-MM-DD the list compares end dates with (see announcementToday) */
  today: string
}

/** Column definitions for the Announcements table. Sort keys match the backend whitelist. */
export function useAnnouncementColumns({
  canEdit,
  onTogglePin,
  today,
}: Options): Column<Announcement>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<Announcement>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums whitespace-nowrap'
    return [
      {
        id: 'title',
        header: t('announcementTitle'),
        sortKey: 'title',
        hideable: false,
        csv: (a) => a.title,
        cell: (a, { compact }) => (
          <AnnouncementTitleCell
            announcement={a}
            to={canEdit ? `/admin/announcements/${a.id}/edit` : undefined}
            compact={compact}
          />
        ),
      },
      {
        id: 'category',
        header: t('category'),
        sortKey: 'category',
        csv: (a) => a.category,
        cell: (a) => <AnnouncementCategoryPill category={a.category} />,
      },
      {
        id: 'pinned',
        header: t('pinned'),
        sortKey: 'is_pinned',
        align: 'center',
        csv: (a) => (a.is_pinned ? 'yes' : 'no'),
        cell: (a) => (
          <AnnouncementPinToggle
            pinned={a.is_pinned}
            title={a.title}
            onToggle={onTogglePin ? () => onTogglePin(a) : undefined}
          />
        ),
      },
      {
        id: 'ends',
        header: t('announcementEnds'),
        sortKey: 'expires_at',
        csv: (a) => a.expires_at ?? '',
        cell: (a) =>
          a.expires_at ? (
            <div className="flex items-center gap-2">
              <span className={muted}>{formatShortDate(a.expires_at, lang)}</span>
              {isAnnouncementExpired(a.expires_at, today) && (
                <StatusChip tone="gray">{t('expiredBadge')}</StatusChip>
              )}
            </div>
          ) : (
            <span className="text-gray-500 dark:text-gray-400 whitespace-nowrap">
              {t('announcementNoEnd')}
            </span>
          ),
      },
      {
        id: 'posted',
        header: t('announcementPosted'),
        sortKey: 'created_at',
        csv: (a) => a.created_at,
        cell: (a) => <span className={muted}>{formatShortDate(a.created_at, lang)}</span>,
      },
      {
        id: 'message',
        header: t('announcementBody'),
        defaultHidden: true,
        wrap: true,
        width: 'max-w-xs',
        csv: (a) => a.body,
        cell: (a) => (
          <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={a.body}>
            {a.body}
          </span>
        ),
      },
      {
        id: 'banner',
        header: t('announcementBannerSection'),
        defaultHidden: true,
        csv: (a) => a.image_url ?? '',
        cell: (a) =>
          a.image_url ? (
            <a
              href={a.image_url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-extrabold text-ink-sky hover:underline"
            >
              {t('tableView')}
            </a>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
    ]
  }, [t, lang, canEdit, onTogglePin, today])
}
