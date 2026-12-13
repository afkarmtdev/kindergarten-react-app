import { Check, Clock, FileText, X, type LucideIcon } from 'lucide-react'
import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { AttendanceMark, AttendanceRecord } from '@/types'
import type { PendingMark } from '@/store/attendanceStore'

export type Status = AttendanceRecord['status']

/** One row of the register: a child and their mark for the day, if any */
export interface SheetRow {
  /** The student id, so selection and pending marks key on the child */
  id: string
  student: { id: string; full_name: string; class_name: string | null; photo_url?: string | null }
  record: AttendanceRecord | null
}

export const STATUSES: {
  value: Status
  icon: LucideIcon
  label: TranslationKey
  /** The wash a picked button wears */
  on: string
  tone: ChipTone
}[] = [
  {
    value: 'present',
    icon: Check,
    label: 'present',
    on: 'bg-wash-mint text-ink-mint',
    tone: 'mint',
  },
  { value: 'absent', icon: X, label: 'absent', on: 'bg-wash-blush text-ink-blush', tone: 'blush' },
  {
    value: 'late',
    icon: Clock,
    label: 'late',
    on: 'bg-wash-butter text-ink-butter',
    tone: 'butter',
  },
  {
    value: 'excused',
    icon: FileText,
    label: 'excused',
    on: 'bg-wash-sky text-ink-sky',
    tone: 'sky',
  },
]

export const isStatus = (value: string): value is Status => STATUSES.some((s) => s.value === value)

/** The status a row shows: the unsaved mark if there is one, else the saved one */
export function shownStatus(row: SheetRow, pending: PendingMark | undefined): Status | null {
  return pending?.status ?? row.record?.status ?? null
}

/** The note a row shows: a note typed but not saved wins over the saved note */
export function shownNote(row: SheetRow, pending: PendingMark | undefined): string {
  if (pending && pending.notes !== undefined) return pending.notes ?? ''
  return row.record?.notes ?? ''
}

export type SheetState = 'unsaved' | 'saved' | 'empty'

export const SHEET_STATE: Record<SheetState, { label: TranslationKey; tone: ChipTone }> = {
  unsaved: { label: 'sheetUnsaved', tone: 'peach' },
  saved: { label: 'sheetSaved', tone: 'mint' },
  empty: { label: 'notMarked', tone: 'gray' },
}

export function sheetState(row: SheetRow, pending: PendingMark | undefined): SheetState {
  if (pending) return 'unsaved'
  return row.record ? 'saved' : 'empty'
}

/** The marks to send for a save. A note nobody touched is left out, so the saved one stays */
export function toMarks(date: string, pending: Map<string, PendingMark>): AttendanceMark[] {
  return [...pending.entries()].map(([student_id, { status, notes }]) =>
    notes === undefined
      ? { student_id, date, status }
      : { student_id, date, status, notes: notes ?? '' }
  )
}
