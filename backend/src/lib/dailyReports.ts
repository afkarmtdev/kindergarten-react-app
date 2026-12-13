// Pure logic for daily reports: tested in dailyReports.test.ts without Supabase.

export const REPORT_FIELDS = [
  'meals_eaten',
  'nap_minutes',
  'toilet_count',
  'mood',
  'activity_note',
  'photo_url',
] as const

export type ReportField = (typeof REPORT_FIELDS)[number]
export type ReportValues = { [K in ReportField]: string | number | null }

/**
 * The full set of report fields to write for one child and day.
 *
 * A save may carry only the fields that changed (a mood picked in the sheet, or Set mood for
 * forty ticked children across pages). An upsert writes every column it is given and nulls the
 * rest, so each row is completed from the live report first: a field the save leaves out keeps
 * its saved value, and a field it sends as null is cleared. A day with no live report (none yet,
 * or one that was cleared) starts from nothing.
 */
export function mergeReport(
  live: Partial<Record<ReportField, unknown>> | null | undefined,
  changes: Partial<Record<ReportField, unknown>>
): ReportValues {
  const out = {} as ReportValues
  for (const field of REPORT_FIELDS) {
    const value = changes[field] !== undefined ? changes[field] : live?.[field]
    out[field] = (value ?? null) as string | number | null
  }
  return out
}
