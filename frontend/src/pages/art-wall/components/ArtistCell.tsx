import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import type { ArtWallItem } from '@/types'

interface ArtistCellProps {
  item: ArtWallItem
  /** The role may open student profiles */
  canViewStudents: boolean
}

/**
 * The artist's name. A link to the student's profile while the artwork is still tied to a
 * student; grey when only the copied name is left; a dash when nobody is named.
 */
export function ArtistCell({ item, canViewStudents }: ArtistCellProps) {
  const t = useT()
  if (!item.student_name) return <span className="text-gray-400 dark:text-gray-500">-</span>
  if (!item.student_id) {
    return (
      <span className="text-gray-500 dark:text-gray-400" title={t('artFormerStudent')}>
        {item.student_name}
      </span>
    )
  }
  return canViewStudents ? (
    <Link
      to={`/admin/students/${item.student_id}`}
      className="font-bold text-gray-700 dark:text-gray-300 hover:text-ink-peach transition-colors"
    >
      {item.student_name}
    </Link>
  ) : (
    <span className="text-gray-700 dark:text-gray-300">{item.student_name}</span>
  )
}
