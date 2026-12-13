import { describe, test, expect } from 'bun:test'
import { markKey, withNotes } from './attendance'

const DATE = '2025-03-01'

describe('withNotes', () => {
  const live = new Map([[markKey('a', DATE), 'Picked up early']])

  test('a mark without a note keeps the live note', () => {
    expect(withNotes([{ student_id: 'a', date: DATE, status: 'late' }], live)).toEqual([
      { student_id: 'a', date: DATE, status: 'late', notes: 'Picked up early' },
    ])
  })

  test('a child with no live mark starts with no note', () => {
    expect(withNotes([{ student_id: 'b', date: DATE, status: 'present' }], live)[0].notes).toBe(
      null
    )
  })

  test('a note that is sent wins, and empty or null clears it', () => {
    const rows = withNotes(
      [
        { student_id: 'a', date: DATE, status: 'absent', notes: 'Fever' },
        { student_id: 'a', date: '2025-03-02', status: 'absent', notes: '' },
        { student_id: 'a', date: DATE, status: 'absent', notes: null },
      ],
      live
    )
    expect(rows.map((r) => r.notes)).toEqual(['Fever', null, null])
  })

  test('the live note is looked up by child and day', () => {
    expect(
      withNotes([{ student_id: 'a', date: '2025-03-02', status: 'late' }], live)[0].notes
    ).toBe(null)
  })
})
