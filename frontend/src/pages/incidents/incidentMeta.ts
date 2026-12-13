import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { IncidentSeverity, IncidentStatus, IncidentType } from '@/types'

export const INCIDENT_TYPES: IncidentType[] = [
  'injury',
  'illness',
  'behavioral',
  'allergic_reaction',
  'other',
]

/** Label and wash pill classes per incident type */
export const INCIDENT_TYPE: Record<IncidentType, { label: TranslationKey; pill: string }> = {
  injury: { label: 'injury', pill: 'bg-wash-peach text-ink-peach' },
  illness: { label: 'illness', pill: 'bg-wash-sky text-ink-sky' },
  behavioral: { label: 'behavioral', pill: 'bg-wash-lavender text-ink-lavender' },
  allergic_reaction: { label: 'allergicReaction', pill: 'bg-wash-blush text-ink-blush' },
  other: {
    label: 'other',
    pill: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
  },
}

export const INCIDENT_SEVERITIES: IncidentSeverity[] = ['minor', 'moderate', 'serious']

export const INCIDENT_SEVERITY: Record<
  IncidentSeverity,
  { label: TranslationKey; tone: ChipTone }
> = {
  minor: { label: 'minor', tone: 'mint' },
  moderate: { label: 'moderate', tone: 'butter' },
  serious: { label: 'serious', tone: 'red' },
}

export const INCIDENT_STATUSES: IncidentStatus[] = ['open', 'resolved']

export const INCIDENT_STATUS: Record<IncidentStatus, { label: TranslationKey; tone: ChipTone }> = {
  open: { label: 'incidentOpen', tone: 'peach' },
  resolved: { label: 'resolved', tone: 'gray' },
}
