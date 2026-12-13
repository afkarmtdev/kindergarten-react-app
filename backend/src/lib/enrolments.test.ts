import { describe, test, expect, mock, beforeEach } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import {
  batchLabel,
  batchOn,
  feeInBatch,
  inBatchDuring,
  loadEnrolmentSpans,
  type EnrolmentSpan,
} from './enrolments'

beforeEach(() => clearMockResponses())

const span = (
  started_on: string,
  class_name: string,
  created_at = started_on,
  ended_on: string | null = null
): EnrolmentSpan => ({
  class_id: class_name.toLowerCase(),
  started_on,
  ended_on,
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

describe('feeInBatch', () => {
  const spans = [span('2026-01-05', 'Rose', '2026-01-05', '2026-06-15'), span('2026-06-15', 'Lily')]

  test('a fee goes to the batch the student was in on its day', () => {
    expect(feeInBatch(spans, 'rose', '2026-06-01', 'lily')).toBe(true)
    expect(feeInBatch(spans, 'lily', '2026-06-01', 'lily')).toBe(false)
    expect(feeInBatch(spans, 'lily', '2026-06-15', 'lily')).toBe(true)
  })

  test('no history: the current class', () => {
    expect(feeInBatch([], 'rose', '2026-06-01', 'rose')).toBe(true)
    expect(feeInBatch([], 'rose', '2026-06-01', null)).toBe(false)
  })
})

describe('inBatchDuring', () => {
  const moved = [span('2026-01-05', 'Rose', '2026-01-05', '2026-06-15'), span('2026-06-15', 'Lily')]

  test('a student who moved mid-month is on both sheets that month', () => {
    expect(inBatchDuring(moved, 'rose', '2026-06-01', '2026-06-30', 'lily')).toBe(true)
    expect(inBatchDuring(moved, 'lily', '2026-06-01', '2026-06-30', 'lily')).toBe(true)
  })

  test('only on the new sheet the months after', () => {
    expect(inBatchDuring(moved, 'rose', '2026-07-01', '2026-07-31', 'lily')).toBe(false)
    expect(inBatchDuring(moved, 'lily', '2026-07-01', '2026-07-31', 'lily')).toBe(true)
  })

  test('not before the stay began', () => {
    expect(inBatchDuring(moved, 'lily', '2026-05-01', '2026-05-31', 'lily')).toBe(false)
  })

  test('a stay that ended on the first day of the month does not count', () => {
    const left = [span('2026-01-05', 'Rose', '2026-01-05', '2026-07-01')]
    expect(inBatchDuring(left, 'rose', '2026-07-01', '2026-07-31', 'rose')).toBe(false)
  })

  test('no history: the current class', () => {
    expect(inBatchDuring([], 'rose', '2026-07-01', '2026-07-31', 'rose')).toBe(true)
    expect(inBatchDuring([], 'rose', '2026-07-01', '2026-07-31', 'lily')).toBe(false)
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
          class_id: 'c-rose',
          started_on: '2026-01-05',
          ended_on: '2027-01-04',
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
    expect(spans.get('s1')?.[0]).toMatchObject({ class_id: 'c-rose', ended_on: '2027-01-04' })
    expect(spans.get('s1')?.[1]).toMatchObject({ class_id: null, ended_on: null })
    expect(spans.get('s2')?.[0].class_name).toBeNull()
  })

  test('no ids, or a failed read: an empty map', async () => {
    expect((await loadEnrolmentSpans([])).size).toBe(0)
    setMockResponse('student_enrolments', { data: null, error: { message: 'down' } })
    expect((await loadEnrolmentSpans(['s1'])).size).toBe(0)
  })
})
