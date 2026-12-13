import { describe, expect, test } from 'vitest'
import { sheetState, shownValue, type SheetRow } from './reportMeta'
import type { DailyReport } from '@/types'

const report = {
  id: 'r1',
  student_id: 's1',
  report_date: '2026-12-13',
  meals_eaten: 'most',
  nap_minutes: 45,
  toilet_count: 0,
  mood: 'happy',
  activity_note: 'Sand play',
  photo_url: null,
  recorded_by: null,
  created_at: '2026-12-13T02:00:00Z',
} as DailyReport

const filled: SheetRow = {
  id: 's1',
  student: { id: 's1', full_name: 'Aisyah', class_name: 'Sunflower' },
  report,
}
const blank: SheetRow = { ...filled, report: null }

describe('shownValue', () => {
  test('shows the saved value when nothing is pending', () => {
    expect(shownValue(filled, undefined, 'mood')).toBe('happy')
    expect(shownValue(filled, undefined, 'toilet_count')).toBe(0)
  })

  test('an edit wins over the saved value, even a cleared one', () => {
    expect(shownValue(filled, { mood: 'tired' }, 'mood')).toBe('tired')
    expect(shownValue(filled, { activity_note: null }, 'activity_note')).toBeNull()
  })

  test('an edit to one field leaves the others on their saved value', () => {
    expect(shownValue(filled, { mood: 'tired' }, 'nap_minutes')).toBe(45)
  })

  test('a child with no report shows nothing', () => {
    expect(shownValue(blank, undefined, 'meals_eaten')).toBeNull()
  })
})

describe('sheetState', () => {
  test('unsaved beats saved and empty', () => {
    expect(sheetState(filled, { mood: 'okay' })).toBe('unsaved')
    expect(sheetState(blank, { mood: 'okay' })).toBe('unsaved')
  })

  test('saved with a report, empty without', () => {
    expect(sheetState(filled, undefined)).toBe('saved')
    expect(sheetState(blank, undefined)).toBe('empty')
  })
})
