// Pure logic for attendance: tested in attendance.test.ts without Supabase.

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'excused'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export interface MarkInput {
  student_id: string
  date: string
  status: AttendanceStatus
  /** Left out: keep the saved note. null or '': clear it */
  notes?: string | null
}

export interface MarkRow {
  student_id: string
  date: string
  status: AttendanceStatus
  notes: string | null
}

/** The key the live notes are looked up by: one row per child and day */
export const markKey = (studentId: string, date: string) => `${studentId}|${date}`

/**
 * The rows to upsert for a save. A mark may leave the note out (the register sets a status on
 * forty ticked children at once, or Mark the rest present). An upsert writes every column it is
 * given, and a batch with mixed keys nulls the missing ones, so a note left out is filled from
 * the live row; a note sent as '' or null clears it.
 */
export function withNotes(marks: MarkInput[], liveNotes: Map<string, string | null>): MarkRow[] {
  return marks.map(({ student_id, date, status, notes }) => ({
    student_id,
    date,
    status,
    notes: notes === undefined ? (liveNotes.get(markKey(student_id, date)) ?? null) : notes || null,
  }))
}
