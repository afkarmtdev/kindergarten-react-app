import { Pin } from 'lucide-react'
import { useT } from '@/hooks/useT'

interface AnnouncementPinToggleProps {
  pinned: boolean
  /** Names the post for screen readers */
  title: string
  /** Omitted when the role may not edit: a plain marker, or a dash when not pinned */
  onToggle?: () => void
}

/** Pin in the row: a butter tile when pinned, a faint pin to press when not */
export function AnnouncementPinToggle({ pinned, title, onToggle }: AnnouncementPinToggleProps) {
  const t = useT()
  const shape = 'inline-flex w-8 h-8 items-center justify-center rounded-full transition-colors'
  const on = 'bg-wash-butter text-ink-butter'

  if (!onToggle) {
    return pinned ? (
      <span className={`${shape} ${on}`} title={t('pinned')}>
        <Pin size={15} className="fill-current" />
        <span className="sr-only">{t('pinned')}</span>
      </span>
    ) : (
      <span className="text-gray-400 dark:text-gray-500">-</span>
    )
  }

  const label = pinned ? t('announcementUnpin') : t('announcementPin')
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={pinned}
      title={label}
      aria-label={`${label}: ${title}`}
      className={`${shape} ${
        pinned
          ? `${on} hover:brightness-95`
          : 'text-gray-400 dark:text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
      }`}
    >
      <Pin size={15} className={pinned ? 'fill-current' : ''} />
    </button>
  )
}
