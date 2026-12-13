// Which class batch a student was in on a given day, from student_enrolments.
// Dated documents (fee records, receipts, statements) print that batch, not the class the
// student is in today.

import { supabase } from '../db/supabase'
import { logger } from './logger'

export interface EnrolmentSpan {
  started_on: string
  created_at: string
  class_name: string | null
  academic_year: string | null
}

/**
 * The stay that covers `day` (YYYY-MM-DD): the latest one that had started by then. A day
 * before the first recorded stay gets the first one, because history only begins when the
 * student was added. Null when the student has no history at all.
 */
export function batchOn(spans: EnrolmentSpan[], day: string): EnrolmentSpan | null {
  if (spans.length === 0) return null
  const ordered = [...spans].sort(
    (a, b) => a.started_on.localeCompare(b.started_on) || a.created_at.localeCompare(b.created_at)
  )
  let found = ordered[0]
  for (const span of ordered) {
    if (span.started_on <= day) found = span
  }
  return found
}

/** "Rose (2026)", the label every screen and document uses for a batch. */
export function batchLabel(span: EnrolmentSpan | null): string | null {
  return span?.class_name ? `${span.class_name} (${span.academic_year ?? ''})` : null
}

/**
 * Every recorded stay of the given students, by student id. A failed read returns an
 * empty map, so callers fall back to the student's current class instead of failing.
 */
export async function loadEnrolmentSpans(
  studentIds: string[]
): Promise<Map<string, EnrolmentSpan[]>> {
  const spans = new Map<string, EnrolmentSpan[]>()
  const ids = [...new Set(studentIds.filter(Boolean))]
  if (ids.length === 0) return spans

  const { data, error } = await supabase
    .from('student_enrolments')
    .select('student_id, started_on, created_at, classrooms(name, academic_year)')
    .in('student_id', ids)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to load enrolment history')
    return spans
  }

  type Batch = { name: string; academic_year: string }
  type Row = {
    student_id: string
    started_on: string
    created_at: string
    classrooms: Batch | Batch[] | null
  }
  for (const row of (data ?? []) as Row[]) {
    const batch = Array.isArray(row.classrooms) ? (row.classrooms[0] ?? null) : row.classrooms
    const list = spans.get(row.student_id) ?? []
    list.push({
      started_on: row.started_on,
      created_at: row.created_at,
      class_name: batch?.name ?? null,
      academic_year: batch?.academic_year ?? null,
    })
    spans.set(row.student_id, list)
  }
  return spans
}
