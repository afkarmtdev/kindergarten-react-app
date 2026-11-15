import { describe, test, expect, vi, afterEach } from 'vitest'
import { isBirthdayToday, splitLastWord, ageInYears, formatShortDate, hashIndex } from './utils'

describe('isBirthdayToday', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  test('returns true when month and day match today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 2, 15)) // March 15 (month is 0-indexed)

    expect(isBirthdayToday('2018-03-15')).toBe(true)
  })

  test('returns true regardless of birth year', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 2, 15))

    expect(isBirthdayToday('2010-03-15')).toBe(true)
    expect(isBirthdayToday('2020-03-15')).toBe(true)
  })

  test('returns false when day does not match', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 2, 15))

    expect(isBirthdayToday('2018-03-16')).toBe(false)
  })

  test('returns false when month does not match', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 2, 15))

    expect(isBirthdayToday('2018-04-15')).toBe(false)
  })

  test('returns false for empty string', () => {
    expect(isBirthdayToday('')).toBe(false)
  })

  test('handles leap day birthday on non-leap year', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2025, 1, 28)) // Feb 28, 2025 (non-leap)

    expect(isBirthdayToday('2020-02-29')).toBe(false)
  })

  test('handles leap day birthday on leap year', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2024, 1, 29)) // Feb 29, 2024 (leap year)

    expect(isBirthdayToday('2020-02-29')).toBe(true)
  })
})

describe('splitLastWord', () => {
  test('splits off the last word and keeps the trailing space on the head', () => {
    expect(splitLastWord('Meet the team')).toEqual(['Meet the ', 'team'])
  })

  test('returns an empty head for a single word', () => {
    expect(splitLastWord('Programmes')).toEqual(['', 'Programmes'])
  })

  test('only splits on the final space', () => {
    expect(splitLastWord('Apa kata ibu bapa')).toEqual(['Apa kata ibu ', 'bapa'])
  })

  test('handles an empty string', () => {
    expect(splitLastWord('')).toEqual(['', ''])
  })
})

describe('ageInYears', () => {
  const today = new Date(2026, 10, 15) // 15 Nov 2026

  test('counts whole years, before and after the birthday', () => {
    expect(ageInYears('2021-03-14', today)).toBe(5)
    expect(ageInYears('2020-11-15', today)).toBe(6)
    expect(ageInYears('2020-11-16', today)).toBe(5)
  })

  test('returns null for an empty, malformed or future date', () => {
    expect(ageInYears('', today)).toBeNull()
    expect(ageInYears('14/03/2021', today)).toBeNull()
    expect(ageInYears('2027-01-01', today)).toBeNull()
  })
})

describe('formatShortDate', () => {
  test('formats a date-only string without shifting the day', () => {
    expect(formatShortDate('2021-03-14', 'en')).toBe('14 Mar 2021')
  })

  test('returns an empty string for missing or invalid input', () => {
    expect(formatShortDate(null, 'en')).toBe('')
    expect(formatShortDate('not a date', 'en')).toBe('')
  })
})

describe('hashIndex', () => {
  test('is stable and within range', () => {
    expect(hashIndex('Melur', 6)).toBe(hashIndex('Melur', 6))
    for (const s of ['', 'a', 'Mawar', 'Kenanga (2026)']) {
      const i = hashIndex(s, 6)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThan(6)
    }
  })
})
