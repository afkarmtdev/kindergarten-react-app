import { Link } from 'react-router-dom'
import type { Announcement } from '@/types'
import { AnnouncementThumb } from './AnnouncementThumb'

interface AnnouncementTitleCellProps {
  announcement: Announcement
  /** Makes the title a link, e.g. to the entry page */
  to?: string
  compact?: boolean
}

/** Table cell: banner thumbnail beside the title and the first line of the message */
export function AnnouncementTitleCell({
  announcement: a,
  to,
  compact = false,
}: AnnouncementTitleCellProps) {
  const titleClass =
    'font-extrabold text-gray-900 dark:text-gray-100 truncate block hover:text-ink-peach transition-colors'

  return (
    <div className="flex items-center gap-3 min-w-0">
      <AnnouncementThumb announcement={a} size={compact ? 'compact' : 'table'} />
      <div className="min-w-0">
        {to ? (
          <Link to={to} className={titleClass}>
            {a.title}
          </Link>
        ) : (
          <span className={titleClass}>{a.title}</span>
        )}
        {!compact && (
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-md">{a.body}</p>
        )}
      </div>
    </div>
  )
}
