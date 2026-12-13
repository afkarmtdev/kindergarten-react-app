import { describe, test, expect } from 'bun:test'
import { resolveYears, rolloverPlanError } from './classBatches'

describe('rolloverPlanError', () => {
  test('accepts a move, a graduation and exceptions', () => {
    expect(
      rolloverPlanError([
        { class_id: 'a', to: 'c', exceptions: [{ student_id: 's1', to: 'leave' }] },
        { class_id: 'b', to: 'graduate', exceptions: [{ student_id: 's2', to: 'c' }] },
      ])
    ).toBeNull()
  })

  test('rejects a class listed twice', () => {
    expect(
      rolloverPlanError([
        { class_id: 'a', to: 'c' },
        { class_id: 'a', to: 'graduate' },
      ])
    ).toBe('A class is listed twice')
  })

  test('rejects a closing class as a destination', () => {
    expect(
      rolloverPlanError([
        { class_id: 'a', to: 'b' },
        { class_id: 'b', to: 'graduate' },
      ])
    ).toBe('A class being closed cannot receive students')
    expect(
      rolloverPlanError([
        { class_id: 'a', to: 'c', exceptions: [{ student_id: 's1', to: 'b' }] },
        { class_id: 'b', to: 'graduate' },
      ])
    ).toBe('A class being closed cannot receive students')
  })

  test('rejects a whole class leaving and a student listed twice', () => {
    expect(rolloverPlanError([{ class_id: 'a', to: 'leave' }])).toBe(
      'A whole class cannot be marked as leaving'
    )
    expect(
      rolloverPlanError([
        {
          class_id: 'a',
          to: 'c',
          exceptions: [
            { student_id: 's1', to: 'leave' },
            { student_id: 's1', to: 'graduate' },
          ],
        },
      ])
    ).toBe('A student is listed twice')
  })
})

describe('resolveYears', () => {
  const batches = [
    { academic_year: '2025', status: 'graduated' },
    { academic_year: '2026', status: 'active' },
    { academic_year: '2027', status: 'active' },
  ]

  test('the saved year wins', () => {
    expect(resolveYears('2026', batches, 2030)).toEqual({
      current: '2026',
      years: ['2027', '2026', '2025'],
    })
  })

  test('falls back to the newest active batch year', () => {
    expect(resolveYears(null, batches, 2030).current).toBe('2027')
  })

  test('falls back to the calendar year and lists it', () => {
    expect(resolveYears(null, [], 2030)).toEqual({ current: '2030', years: ['2030'] })
    expect(resolveYears('', [{ academic_year: '2025', status: 'graduated' }], 2030)).toEqual({
      current: '2030',
      years: ['2030', '2025'],
    })
  })
})
