import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { JobPostingStatus, JobType } from '@/types'

export const POSTING_STATUSES: JobPostingStatus[] = ['draft', 'published', 'closed']

// Published is the only one the website lists
export const POSTING_STATUS: Record<JobPostingStatus, { label: TranslationKey; tone: ChipTone }> = {
  draft: { label: 'posting_draft', tone: 'gray' },
  published: { label: 'posting_published', tone: 'mint' },
  closed: { label: 'posting_closed', tone: 'peach' },
}

export const JOB_TYPES: JobType[] = ['full_time', 'part_time', 'contract', 'internship']

export const JOB_TYPE: Record<JobType, { label: TranslationKey; tone: ChipTone }> = {
  full_time: { label: 'fullTime', tone: 'sky' },
  part_time: { label: 'partTime', tone: 'mint' },
  contract: { label: 'contract', tone: 'butter' },
  internship: { label: 'internship', tone: 'lavender' },
}

const ringgit = (n: number) =>
  `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`

/** "RM 2,500", "RM 2,500 - RM 3,500", or '' when no pay is given */
export function formatPay(min?: number | null, max?: number | null): string {
  if (min == null && max == null) return ''
  if (min == null) return ringgit(Number(max))
  if (max == null || Number(max) === Number(min)) return ringgit(Number(min))
  return `${ringgit(Number(min))} - ${ringgit(Number(max))}`
}
