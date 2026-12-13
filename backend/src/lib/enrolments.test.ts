import { describe, test, expect, mock, beforeEach } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import { batchLabel, batchOn, loadEnrolmentSpans, type EnrolmentSpan } from './enrolments'

beforeEach(() => clearMockResponses())

const span = (started_on: string, class_name: string, created_at = started_on): EnrolmentSpan => ({
  started_on,
  created_at,
  class_name,
  academic_year: started_on.slice(0, 4),
})

describe('batchOn', () => {
  const spans = [span('2027-01-04', 'Lily'), span('2026-01-05', 'Rose')]

  test('picks the stay that had started by that day', () => {
    expect(batchOn(spans, '2026-06-01')?.class_name).toBe('Rose')
    expect(batchOn(spans, '2027-06-01')?.class_name).toBe('Lily')
  })

  test('the day a student moves belongs to the new batch', () => {
    expect(batchOn(spans, '2027-01-04')?.class_name).toBe('Lily')
    expect(batchOn(spans, '2027-01-03')?.class_name).toBe('Rose')
  })

  test('two stays starting the same day: the one recorded last', () => {
    const sameDay = [
      span('2026-03-01', 'Second', '2026-03-01T10:00:00Z'),
      span('2026-03-01', 'First', '2026-03-01T09:00:00Z'),
    ]
    expect(batchOn(sameDay, '2026-03-01')?.class_name).toBe('Second')
  })

  test('a day before any history gets the first stay', () => {
    expect(batchOn(spans, '2025-11-01')?.class_name).toBe('Rose')
  })

  test('no history: null', () => {
    expect(batchOn([], '2026-06-01')).toBeNull()
  })
})

describe('batchLabel', () => {
  test('name and year, or null', () => {
    expect(batchLabel(span('2026-01-05', 'Rose'))).toBe('Rose (2026)')
    expect(batchLabel(null)).toBeNull()
    expect(batchLabel({ ...span('2026-01-05', 'Rose'), class_name: null })).toBeNull()
  })
})

describe('loadEnrolmentSpans', () => {
  test('groups rows by student and flattens the batch', async () => {
    setMockResponse('student_enrolments', {
      data: [
        {
          student_id: 's1',
          started_on: '2026-01-05',
          created_at: '2026-01-05T00:00:00Z',
          classrooms: { name: 'Rose', academic_year: '2026' },
        },
        {
          student_id: 's1',
          started_on: '2027-01-04',
          created_at: '2027-01-04T00:00:00Z',
          classrooms: [{ name: 'Lily', academic_year: '2027' }],
        },
        {
          student_id: 's2',
          started_on: '2026-01-05',
          created_at: '2026-01-05T00:00:00Z',
          classrooms: null,
        },
      ],
      error: null,
    })

    const spans = await loadEnrolmentSpans(['s1', 's2', 's1'])
    expect(spans.get('s1')?.map((s) => s.class_name)).toEqual(['Rose', 'Lily'])
    expect(spans.get('s2')?.[0].class_name).toBeNull()
  })

  test('no ids, or a failed read: an empty map', async () => {
    expect((await loadEnrolmentSpans([])).size).toBe(0)
    setMockResponse('student_enrolments', { data: null, error: { message: 'down' } })
    expect((await loadEnrolmentSpans(['s1'])).size).toBe(0)
  })
})
