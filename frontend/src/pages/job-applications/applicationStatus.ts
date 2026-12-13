import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { ApplicationStatus } from '@/types'

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'new',
  'reviewed',
  'interviewed',
  'hired',
  'rejected',
]

export const APPLICATION_STATUS: Record<
  ApplicationStatus,
  { label: TranslationKey; tone: ChipTone }
> = {
  new: { label: 'app_new', tone: 'sky' },
  reviewed: { label: 'app_reviewed', tone: 'butter' },
  interviewed: { label: 'app_interviewed', tone: 'lavender' },
  hired: { label: 'app_hired', tone: 'mint' },
  rejected: { label: 'app_rejected', tone: 'gray' },
}
