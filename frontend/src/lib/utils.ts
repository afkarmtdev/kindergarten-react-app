/**
 * Returns true if today's month and day match the given date string (YYYY-MM-DD).
 * Uses integer comparison to avoid timezone-shift issues with `new Date(dob)`.
 */
export function isBirthdayToday(dob: string): boolean {
  if (!dob) return false
  const today = new Date()
  const [, month, day] = dob.split('-')
  return parseInt(month, 10) === today.getMonth() + 1 && parseInt(day, 10) === today.getDate()
}

/**
 * Splits "Meet the team" into ["Meet the ", "team"] so a heading's last word
 * can carry an accent. A single word comes back as ["", word].
 */
export function splitLastWord(title: string): [string, string] {
  const idx = title.lastIndexOf(' ')
  return idx === -1 ? ['', title] : [title.slice(0, idx + 1), title.slice(idx + 1)]
}

/** Whole years between a YYYY-MM-DD birth date and `today`. */
export function ageInYears(dob: string, today: Date = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob ?? '')
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  let age = today.getFullYear() - y
  const beforeBirthday =
    today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d)
  if (beforeBirthday) age--
  return age < 0 ? null : age
}

/**
 * "14 Mar 2021" (en) or "14 Mac 2021" (ms). Date-only strings are read as local dates,
 * so they never shift a day in a timezone behind UTC.
 */
export function formatShortDate(value: string | null | undefined, lang: 'en' | 'ms'): string {
  if (!value) return ''
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** Stable index in [0, n) for a string, e.g. to give each class or person a fixed colour. */
export function hashIndex(value: string, n: number): number {
  let h = 0
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0
  return Math.abs(h) % n
}
