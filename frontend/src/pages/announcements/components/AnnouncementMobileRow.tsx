import { Link } from 'react-router-dom'
import { Pin } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Announcement } from '@/types'
import { isAnnouncementExpired } from '../announcementMeta'
import { AnnouncementThumb } from './AnnouncementThumb'
import { AnnouncementCategoryPill } from './AnnouncementCategoryPill'

interface AnnouncementMobileRowProps {
  announcement: Announcement
  canEdit: boolean
  today: string
}

/**
 * Stacked Announcements row for phones: the banner on the left; title, category and state
 * chips, then the dates on the right. A link to the entry page; pin and delete are in the menu.
 */
export function AnnouncementMobileRow({
  announcement: a,
  canEdit,
  today,
}: AnnouncementMobileRowProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const body = (
    <div className="flex items-start gap-3 py-0.5">
      <AnnouncementThumb announcement={a} size="list" />
      <div className="min-w-0 space-y-1.5">
        <p className="font-extrabold text-gray-900 dark:text-white line-clamp-2">{a.title}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <AnnouncementCategoryPill category={a.category} />
          {a.is_pinned && (
            <span className="inline-flex h-6 items-center gap-1 px-2.5 rounded-full text-[11px] font-extrabold bg-wash-butter text-ink-butter">
              <Pin size={11} className="fill-current" />
              {t('pinnedBadge')}
            </span>
          )}
          {isAnnouncementExpired(a.expires_at, today) && (
            <StatusChip tone="gray">{t('expiredBadge')}</StatusChip>
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          <span className="whitespace-nowrap">
            {t('announcementPosted')} {formatShortDate(a.created_at, lang)}
          </span>
          {a.expires_at && (
            <>
              ,{' '}
              <span className="whitespace-nowrap">
                {t('announcementEnds').toLowerCase()} {formatShortDate(a.expires_at, lang)}
              </span>
            </>
          )}
        </p>
      </div>
    </div>
  )

  return canEdit ? (
    <Link to={`/admin/announcements/${a.id}/edit`} className="block">
      {body}
    </Link>
  ) : (
    body
  )
}
