import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { ageInYears } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { ClassLabel } from '@/components/ui/data-table/ClassLabel'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Student } from '@/types'
import { STUDENT_STATUS } from '../studentStatus'

/** Stacked Students row for phones: name and status, then class and age, then parent */
export function StudentMobileRow({ student: s }: { student: Student }) {
  const t = useT()
  const age = ageInYears(s.date_of_birth)
  const status = STUDENT_STATUS[s.status]

  return (
    <Link to={`/admin/students/${s.id}`} className="flex items-start gap-3">
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <AvatarCell name={s.full_name} photoUrl={s.photo_url} size="list" />
          <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>
        </div>
        <div className="pl-[52px] text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
          <p className="flex items-center gap-1.5 flex-wrap">
            <ClassLabel name={s.class_name} />
            <span>
              {age !== null && `${t('yearsShort', { n: age })}, `}
              {s.gender === 'male' ? t('boy') : t('girl')}
            </span>
          </p>
          {s.parent && (
            <p className="truncate tabular-nums">
              {s.parent.full_name}
              {s.parent.phone && `, ${s.parent.phone}`}
            </p>
          )}
        </div>
      </div>
      <ChevronRight size={16} className="mt-3 shrink-0 text-gray-400 dark:text-gray-500" />
    </Link>
  )
}
