import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { ClassRoom } from '@/types'
import { CLASS_STATUS } from '../classStatus'

/** Stacked Classes row for phones: name and status, then year and level, then teacher and seats */
export function ClassMobileRow({
  classroom: c,
  canEdit,
}: {
  classroom: ClassRoom
  canEdit: boolean
}) {
  const t = useT()
  const status = CLASS_STATUS[c.status]
  const body = (
    <>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-extrabold text-gray-900 dark:text-white truncate">
            {c.name}{' '}
            <span className="font-semibold text-gray-500 dark:text-gray-400">
              ({c.academic_year})
            </span>
          </p>
          <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
          <p className="truncate">
            {c.level ? `${t('classLevelYears', { n: c.level })}, ` : ''}
            {c.teacher_name}
          </p>
          <p className="tabular-nums">
            {t('colSeats')}: {t('classSeatsOf', { n: c.student_count ?? 0, cap: c.capacity })}
          </p>
        </div>
      </div>
      {canEdit && (
        <ChevronRight size={16} className="mt-1 shrink-0 text-gray-400 dark:text-gray-500" />
      )}
    </>
  )

  return canEdit ? (
    <Link to={`/admin/classes/${c.id}/edit`} className="flex items-start gap-3">
      {body}
    </Link>
  ) : (
    <div className="flex items-start gap-3">{body}</div>
  )
}
