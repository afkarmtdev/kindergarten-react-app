import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { hashIndex } from '@/lib/utils'

// Wash backgrounds with their matching ink, per the icon-tile rule
const TONES = [
  'bg-wash-peach text-ink-peach',
  'bg-wash-sky text-ink-sky',
  'bg-wash-mint text-ink-mint',
  'bg-wash-lavender text-ink-lavender',
  'bg-wash-butter text-ink-butter',
  'bg-wash-blush text-ink-blush',
]

interface AvatarCellProps {
  name: string
  photoUrl?: string | null
  subtitle?: ReactNode
  compact?: boolean
  /** Makes the name a link, e.g. to the profile */
  to?: string
  /** Larger avatar for the phone list */
  size?: 'table' | 'list'
}

/** Photo (or initials on a wash) beside a bold name and an optional second line */
export function AvatarCell({
  name,
  photoUrl,
  subtitle,
  compact = false,
  to,
  size = 'table',
}: AvatarCellProps) {
  const box =
    size === 'list'
      ? 'w-10 h-10 rounded-xl text-xs'
      : compact
        ? 'w-7 h-7 rounded-lg text-[10px]'
        : 'w-9 h-9 rounded-xl text-xs'
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
  const nameClass =
    'font-extrabold text-gray-900 dark:text-gray-100 truncate block hover:text-ink-peach transition-colors'

  return (
    <div className="flex items-center gap-3 min-w-0">
      {photoUrl ? (
        <img src={photoUrl} alt="" className={`${box} object-cover shrink-0`} loading="lazy" />
      ) : (
        <span
          className={`${box} ${TONES[hashIndex(name, TONES.length)]} shrink-0 flex items-center justify-center font-extrabold`}
        >
          {initials}
        </span>
      )}
      <div className="min-w-0">
        {to ? (
          <Link to={to} className={nameClass}>
            {name}
          </Link>
        ) : (
          <span className={nameClass}>{name}</span>
        )}
        {subtitle && !compact && (
          <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{subtitle}</div>
        )}
      </div>
    </div>
  )
}
