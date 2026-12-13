import { useMemo } from 'react'
import { Check } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import type { Column } from '@/components/ui/data-table/types'
import type { Incident, IncidentStatus } from '@/types'
import {
  INCIDENT_SEVERITY,
  INCIDENT_STATUS,
  INCIDENT_STATUSES,
  INCIDENT_TYPE,
} from './incidentMeta'

interface Options {
  canEdit: boolean
  /** Omitted when the role may not edit incidents: the status shows as a plain chip */
  onStatusChange?: (incident: Incident, status: IncidentStatus) => void
}

/** Column definitions for the Incidents table. Sort keys match the backend whitelist. */
export function useIncidentColumns({ canEdit, onStatusChange }: Options): Column<Incident>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<Incident>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    const dash = <span className="text-gray-400 dark:text-gray-500">-</span>
    const statusOptions = INCIDENT_STATUSES.map((s) => ({
      value: s,
      label: t(INCIDENT_STATUS[s].label),
      tone: INCIDENT_STATUS[s].tone,
    }))
    const text = (value: string | null | undefined) =>
      value ? <span className="text-gray-700 dark:text-gray-300">{value}</span> : dash
    return [
      {
        id: 'student',
        header: t('colStudent'),
        hideable: false,
        csv: (i) => i.students?.full_name ?? '',
        cell: (i, { compact }) => (
          <AvatarCell
            name={i.students?.full_name ?? '-'}
            photoUrl={i.students?.photo_url}
            to={canEdit ? `/admin/incidents/${i.id}/edit` : undefined}
            compact={compact}
            subtitle={i.students?.class_name ?? undefined}
          />
        ),
      },
      {
        id: 'class',
        header: t('class'),
        defaultHidden: true,
        csv: (i) => i.students?.class_name ?? '',
        cell: (i) => text(i.students?.class_name),
      },
      {
        id: 'date',
        header: t('date'),
        sortKey: 'incident_date',
        csv: (i) => i.incident_date,
        cell: (i, { compact }) => (
          <div className={muted}>
            <p>{formatShortDate(i.incident_date, lang)}</p>
            {!compact && i.incident_time && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {i.incident_time.slice(0, 5)}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'time',
        header: t('incidentTime'),
        sortKey: 'incident_time',
        defaultHidden: true,
        csv: (i) => i.incident_time?.slice(0, 5) ?? '',
        cell: (i) => <span className={muted}>{i.incident_time?.slice(0, 5) ?? '-'}</span>,
      },
      {
        id: 'type',
        header: t('incidentType'),
        sortKey: 'type',
        csv: (i) => i.type,
        cell: (i) => (
          <span
            className={`inline-flex h-6 items-center px-2.5 rounded-full text-[11px] font-extrabold ${INCIDENT_TYPE[i.type].pill}`}
          >
            {t(INCIDENT_TYPE[i.type].label)}
          </span>
        ),
      },
      {
        id: 'severity',
        header: t('severity'),
        sortKey: 'severity',
        csv: (i) => i.severity,
        cell: (i) => (
          <StatusChip tone={INCIDENT_SEVERITY[i.severity].tone}>
            {t(INCIDENT_SEVERITY[i.severity].label)}
          </StatusChip>
        ),
      },
      {
        id: 'description',
        header: t('incidentWhatHappened'),
        wrap: true,
        width: 'max-w-xs',
        csv: (i) => i.description,
        cell: (i) => (
          <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={i.description}>
            {i.description}
          </span>
        ),
      },
      {
        id: 'location',
        header: t('incidentLocation'),
        sortKey: 'location',
        defaultHidden: true,
        csv: (i) => i.location ?? '',
        cell: (i) => text(i.location),
      },
      {
        id: 'action',
        header: t('actionTaken'),
        wrap: true,
        width: 'max-w-xs',
        defaultHidden: true,
        csv: (i) => i.action_taken,
        cell: (i) => (
          <span className="line-clamp-2 text-gray-600 dark:text-gray-300">{i.action_taken}</span>
        ),
      },
      {
        id: 'witness',
        header: t('witnessedBy'),
        defaultHidden: true,
        csv: (i) => i.witnessed_by ?? '',
        cell: (i) => text(i.witnessed_by),
      },
      {
        id: 'notified',
        header: t('parentNotified'),
        headerCell: t('incidentParentShort'),
        align: 'center',
        csv: (i) => (i.parent_notified ? 'yes' : 'no'),
        cell: (i) =>
          i.parent_notified ? (
            <span
              title={t('parentNotified')}
              className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-wash-mint text-ink-mint"
            >
              <Check size={14} />
              <span className="sr-only">{t('yes')}</span>
            </span>
          ) : (
            <span className="text-xs font-extrabold text-red-600 dark:text-red-400">
              {t('incidentNotYet')}
            </span>
          ),
      },
      {
        id: 'status',
        header: t('status'),
        sortKey: 'status',
        csv: (i) => i.status,
        cell: (i) =>
          onStatusChange ? (
            <StatusSelect
              label={`${t('status')}: ${i.students?.full_name ?? ''}`}
              value={i.status}
              options={statusOptions}
              onChange={(value) => {
                const next = INCIDENT_STATUSES.find((s) => s === value)
                if (next && next !== i.status) onStatusChange(i, next)
              }}
            />
          ) : (
            <StatusChip tone={INCIDENT_STATUS[i.status].tone}>
              {t(INCIDENT_STATUS[i.status].label)}
            </StatusChip>
          ),
      },
      {
        id: 'follow_up',
        header: t('followUpNotes'),
        defaultHidden: true,
        wrap: true,
        width: 'max-w-xs',
        csv: (i) => i.follow_up_notes ?? '',
        cell: (i) => text(i.follow_up_notes),
      },
      {
        id: 'recorded_by',
        header: t('incidentRecordedBy'),
        defaultHidden: true,
        csv: (i) => i.recorded_by ?? '',
        cell: (i) => text(i.recorded_by),
      },
    ]
  }, [t, lang, canEdit, onStatusChange])
}
