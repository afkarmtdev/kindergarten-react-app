// Which class batch a student was in on a given day, from student_enrolments.
// Dated documents (fee records, receipts, statements) print that batch, not the class the
// student is in today.

import { supabase } from '../db/supabase'
import { logger } from './logger'

export interface EnrolmentSpan {
  /** The batch (classrooms row) of the stay */
  class_id: string | null
  started_on: string
  /** Null while the stay is open */
  ended_on: string | null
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

/**
 * Whether a fee dated `day` belongs to batch `classId`: the batch the student was in that day.
 * A student with no recorded history falls back to their current class.
 */
export function feeInBatch(
  spans: EnrolmentSpan[],
  classId: string,
  day: string,
  currentClassId: string | null
): boolean {
  const then = batchOn(spans, day)
  return then ? then.class_id === classId : currentClassId === classId
}

/**
 * Whether the student was in batch `classId` on any day from `start` to `end` (YYYY-MM-DD,
 * inclusive), so a class sheet lists them even with no fee that month. A stay that ended on
 * `start` does not count: the day a student moves belongs to the new batch (see batchOn).
 * A student with no recorded history falls back to their current class.
 */
export function inBatchDuring(
  spans: EnrolmentSpan[],
  classId: string,
  start: string,
  end: string,
  currentClassId: string | null
): boolean {
  if (spans.length === 0) return currentClassId === classId
  return spans.some(
    (s) =>
      s.class_id === classId && s.started_on <= end && (s.ended_on === null || s.ended_on > start)
  )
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
    .select(
      'student_id, class_id, started_on, ended_on, created_at, classrooms(name, academic_year)'
    )
    .in('student_id', ids)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to load enrolment history')
    return spans
  }

  type Batch = { name: string; academic_year: string }
  type Row = {
    student_id: string
    class_id: string | null
    started_on: string
    ended_on: string | null
    created_at: string
    classrooms: Batch | Batch[] | null
  }
  for (const row of (data ?? []) as Row[]) {
    const batch = Array.isArray(row.classrooms) ? (row.classrooms[0] ?? null) : row.classrooms
    const list = spans.get(row.student_id) ?? []
    list.push({
      class_id: row.class_id ?? null,
      started_on: row.started_on,
      ended_on: row.ended_on ?? null,
      created_at: row.created_at,
      class_name: batch?.name ?? null,
      academic_year: batch?.academic_year ?? null,
    })
    spans.set(row.student_id, list)
  }
  return spans
}
