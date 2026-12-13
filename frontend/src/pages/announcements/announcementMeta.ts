import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { Announcement } from '@/types'

export type AnnouncementCategory = Announcement['category']

export const ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'general',
  'holiday',
  'event',
  'reminder',
]

/** Label and wash per category; the same hues the website uses for its notice pills */
export const ANNOUNCEMENT_CATEGORY: Record<
  AnnouncementCategory,
  { label: TranslationKey; tone: ChipTone }
> = {
  general: { label: 'categoryGeneral', tone: 'sky' },
  holiday: { label: 'categoryHoliday', tone: 'mint' },
  event: { label: 'categoryEvent', tone: 'lavender' },
  reminder: { label: 'categoryReminder', tone: 'butter' },
}

/**
 * Today as the backend decides "live" and "expired": the UTC date, which is what the website
 * and portal endpoints use too. A local date would call a post expired between midnight and
 * 8 am in Malaysia while families can still see it.
 */
export function announcementToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** Past its end date, so no longer on the website or in the portal */
export function isAnnouncementExpired(
  expiresAt: string | null | undefined,
  today: string = announcementToday()
): boolean {
  return Boolean(expiresAt) && String(expiresAt) < today
}
