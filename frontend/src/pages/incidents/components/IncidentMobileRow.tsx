import type { ReactNode } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Incident } from '@/types'
import { INCIDENT_SEVERITY, INCIDENT_TYPE } from '../incidentMeta'

interface IncidentMobileRowProps {
  incident: Incident
  /** The status control: a select when the role may edit, else a chip */
  status: ReactNode
}

/**
 * Stacked Incidents row for phones: student, then severity and status, then when and what.
 * Not a link, because the status select sits inside it; Edit is in the row menu.
 */
export function IncidentMobileRow({ incident: i, status }: IncidentMobileRowProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  return (
    <div className="space-y-1.5">
      <AvatarCell
        name={i.students?.full_name ?? '-'}
        photoUrl={i.students?.photo_url}
        size="list"
      />
      <div className="pl-[52px] space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusChip tone={INCIDENT_SEVERITY[i.severity].tone}>
            {t(INCIDENT_SEVERITY[i.severity].label)}
          </StatusChip>
          {status}
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
          <p className="truncate tabular-nums">
            <span className="font-bold text-gray-700 dark:text-gray-200">
              {t(INCIDENT_TYPE[i.type].label)}
            </span>
            , {formatShortDate(i.incident_date, lang)}
            {i.incident_time && ` ${i.incident_time.slice(0, 5)}`}
            {i.students?.class_name && `, ${i.students.class_name}`}
          </p>
          <p className="line-clamp-2">{i.description}</p>
          {!i.parent_notified && (
            <p className="font-extrabold text-red-600 dark:text-red-400">
              {t('incidentParentNotTold')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
