import type { DayKey, OperatingHours } from '@/types'

/**
 * The school's own clock. Operating hours are entered in school time, so "open
 * now" is worked out in this zone whatever time zone the visitor's device is in.
 */
export const SCHOOL_TIME_ZONE = 'Asia/Kuala_Lumpur'

const WEEK: DayKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

export interface OpenStatus {
  open: boolean
  /** Today's closing time ("18:00") while open. */
  closesAt?: string
  /** The next opening while closed. Absent when no day of the week has hours. */
  next?: { day: DayKey; time: string; today: boolean }
}

/** "07:30" → 450. Anything else (blank, malformed) → null. */
function toMinutes(t: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? '')
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** The weekday and minutes past midnight on the school's wall clock at `now`. */
export function schoolClock(
  now: Date,
  timeZone = SCHOOL_TIME_ZONE
): { day: DayKey; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  return {
    day: get('weekday').toLowerCase() as DayKey,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

/**
 * Whether the school is open at `now`, with today's closing time, or the next
 * opening (later today, or the next day that has hours). A day counts as open
 * only when both its open and close times are filled in, as in Settings.
 */
export function getOpenStatus(
  hours: OperatingHours,
  now: Date,
  timeZone = SCHOOL_TIME_ZONE
): OpenStatus {
  const { day, minutes } = schoolClock(now, timeZone)
  const today = hours[day]
  const open = toMinutes(today?.open)
  const close = toMinutes(today?.close)

  if (open !== null && close !== null) {
    if (minutes >= open && minutes < close) return { open: true, closesAt: today.close }
    if (minutes < open) return { open: false, next: { day, time: today.open, today: true } }
  }

  const start = WEEK.indexOf(day)
  for (let i = 1; i <= 7; i++) {
    const d = WEEK[(start + i) % 7]
    if (toMinutes(hours[d]?.open) !== null && toMinutes(hours[d]?.close) !== null) {
      return { open: false, next: { day: d, time: hours[d].open, today: false } }
    }
  }
  return { open: false }
}

/** True when at least one day has both an open and a close time. */
export function hasAnyHours(hours: OperatingHours | null): hours is OperatingHours {
  return (
    !!hours &&
    WEEK.some((d) => toMinutes(hours[d]?.open) !== null && toMinutes(hours[d]?.close) !== null)
  )
}

/** Short weekday name for a day key in the given locale: "Mon" / "Isn". */
export function shortWeekday(day: DayKey, locale: string): string {
  // 1 January 2024 was a Monday.
  const date = new Date(Date.UTC(2024, 0, 1 + WEEK.indexOf(day)))
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(date)
}
