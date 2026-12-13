import { describe, test, expect } from 'vitest'
import type { AttendanceRecord } from '@/types'
import {
  isStatus,
  sheetState,
  shownNote,
  shownStatus,
  toMarks,
  type SheetRow,
} from './attendanceMeta'

const DATE = '2026-12-13'
const record = (over: Partial<AttendanceRecord> = {}): AttendanceRecord => ({
  id: 'r1',
  student_id: 's1',
  date: DATE,
  status: 'late',
  notes: 'Bus was late',
  recorded_by: 'teacher@example.com',
  created_at: '2026-12-13T00:00:00Z',
  ...over,
})
const row = (rec: AttendanceRecord | null = null): SheetRow => ({
  id: 's1',
  student: { id: 's1', full_name: 'Aisyah', class_name: 'Rose' },
  record: rec,
})

describe('shownStatus', () => {
  test('an unsaved mark wins, then the saved one, else nothing', () => {
    expect(shownStatus(row(record()), { status: 'present' })).toBe('present')
    expect(shownStatus(row(record()), undefined)).toBe('late')
    expect(shownStatus(row(), undefined)).toBeNull()
  })
})

describe('shownNote', () => {
  test('a typed note wins, and an emptied note shows empty', () => {
    expect(shownNote(row(record()), { status: 'late', notes: 'Rain' })).toBe('Rain')
    expect(shownNote(row(record()), { status: 'late', notes: null })).toBe('')
  })

  test('a status change alone still shows the saved note', () => {
    expect(shownNote(row(record()), { status: 'absent' })).toBe('Bus was late')
    expect(shownNote(row(), undefined)).toBe('')
  })
})

describe('sheetState', () => {
  test('unsaved, saved or not marked', () => {
    expect(sheetState(row(record()), { status: 'present' })).toBe('unsaved')
    expect(sheetState(row(record()), undefined)).toBe('saved')
    expect(sheetState(row(), undefined)).toBe('empty')
  })
})

describe('toMarks', () => {
  test('sends a note only when it was touched; an emptied note clears it', () => {
    const pending = new Map([
      ['s1', { status: 'present' as const }],
      ['s2', { status: 'absent' as const, notes: 'Fever' }],
      ['s3', { status: 'late' as const, notes: null }],
    ])
    expect(toMarks(DATE, pending)).toEqual([
      { student_id: 's1', date: DATE, status: 'present' },
      { student_id: 's2', date: DATE, status: 'absent', notes: 'Fever' },
      { student_id: 's3', date: DATE, status: 'late', notes: '' },
    ])
  })
})

describe('isStatus', () => {
  test('knows the four statuses', () => {
    expect(['present', 'absent', 'late', 'excused'].every(isStatus)).toBe(true)
    expect(isStatus('unmarked')).toBe(false)
  })
})
