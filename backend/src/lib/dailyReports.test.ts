import { describe, expect, test } from 'bun:test'
import { mergeReport } from './dailyReports'

const live = {
  meals_eaten: 'all',
  nap_minutes: 60,
  toilet_count: 2,
  mood: 'happy',
  activity_note: 'Painted',
  photo_url: null,
}

describe('mergeReport', () => {
  test('a field left out keeps its saved value', () => {
    expect(mergeReport(live, { mood: 'tired' })).toEqual({ ...live, mood: 'tired' })
  })

  test('a field sent as null is cleared', () => {
    expect(mergeReport(live, { activity_note: null }).activity_note).toBeNull()
  })

  test('no live report starts from nothing', () => {
    expect(mergeReport(null, { nap_minutes: 45 })).toEqual({
      meals_eaten: null,
      nap_minutes: 45,
      toilet_count: null,
      mood: null,
      activity_note: null,
      photo_url: null,
    })
  })

  test('zero is a value, not a gap', () => {
    expect(mergeReport(live, { toilet_count: 0 }).toilet_count).toBe(0)
  })

  test('ignores keys that are not report fields', () => {
    const out = mergeReport(live, { mood: 'okay', student_id: 'x' } as never)
    expect(Object.keys(out)).toHaveLength(6)
  })
})
