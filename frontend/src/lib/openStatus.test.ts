import { describe, test, expect } from 'vitest'
import { getOpenStatus, hasAnyHours, schoolClock, shortWeekday } from './openStatus'
import type { OperatingHours } from '@/types'

const CLOSED = { open: '', close: '' }
const FULL = { open: '07:30', close: '18:00' }

const WEEKDAYS: OperatingHours = {
  monday: FULL,
  tuesday: FULL,
  wednesday: FULL,
  thursday: FULL,
  friday: FULL,
  saturday: CLOSED,
  sunday: CLOSED,
}

const NO_HOURS: OperatingHours = {
  monday: CLOSED,
  tuesday: CLOSED,
  wednesday: CLOSED,
  thursday: CLOSED,
  friday: CLOSED,
  saturday: CLOSED,
  sunday: CLOSED,
}

// Kuala Lumpur is UTC+8 all year. 8 Dec 2026 is a Tuesday.
const kl = (isoLocal: string) => new Date(`${isoLocal}+08:00`)

describe('schoolClock', () => {
  test('reads the weekday and minutes in Kuala Lumpur time', () => {
    expect(schoolClock(kl('2026-12-08T10:40:00'))).toEqual({ day: 'tuesday', minutes: 640 })
  })

  test('a UTC evening is already the next morning at the school', () => {
    // 23:30 UTC on Monday is 07:30 on Tuesday in Kuala Lumpur.
    expect(schoolClock(new Date('2026-12-07T23:30:00Z'))).toEqual({
      day: 'tuesday',
      minutes: 450,
    })
  })

  test('midnight is minute 0, not 24:00', () => {
    expect(schoolClock(kl('2026-12-09T00:00:00')).minutes).toBe(0)
  })
})

describe('getOpenStatus', () => {
  test('open during hours, with the closing time', () => {
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-08T10:40:00'))).toEqual({
      open: true,
      closesAt: '18:00',
    })
  })

  test('open from the opening minute', () => {
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-08T07:30:00')).open).toBe(true)
  })

  test('closed at the closing minute, opens the next day', () => {
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-08T18:00:00'))).toEqual({
      open: false,
      next: { day: 'wednesday', time: '07:30', today: false },
    })
  })

  test('before opening, opens later today', () => {
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-08T06:15:00'))).toEqual({
      open: false,
      next: { day: 'tuesday', time: '07:30', today: true },
    })
  })

  test('Friday evening and the weekend point to Monday', () => {
    const monday = { open: false, next: { day: 'monday', time: '07:30', today: false } }
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-11T19:00:00'))).toEqual(monday)
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-12T10:00:00'))).toEqual(monday)
    expect(getOpenStatus(WEEKDAYS, kl('2026-12-13T23:59:00'))).toEqual(monday)
  })

  test('a day with only one of its two times counts as closed', () => {
    const hours = { ...WEEKDAYS, tuesday: { open: '07:30', close: '' } }
    expect(getOpenStatus(hours, kl('2026-12-08T10:00:00'))).toEqual({
      open: false,
      next: { day: 'wednesday', time: '07:30', today: false },
    })
  })

  test('the only open day is today and already over: next week', () => {
    const hours = {
      ...WEEKDAYS,
      monday: CLOSED,
      wednesday: CLOSED,
      thursday: CLOSED,
      friday: CLOSED,
    }
    expect(getOpenStatus(hours, kl('2026-12-08T20:00:00'))).toEqual({
      open: false,
      next: { day: 'tuesday', time: '07:30', today: false },
    })
  })

  test('no hours at all: closed with no next opening', () => {
    expect(getOpenStatus(NO_HOURS, kl('2026-12-08T10:00:00'))).toEqual({ open: false })
  })
})

describe('hasAnyHours', () => {
  test('null and an all-blank week have none', () => {
    expect(hasAnyHours(null)).toBe(false)
    expect(hasAnyHours(NO_HOURS)).toBe(false)
  })

  test('one filled day is enough', () => {
    expect(hasAnyHours(WEEKDAYS)).toBe(true)
  })
})

describe('shortWeekday', () => {
  test('English and Malay short names', () => {
    expect(shortWeekday('monday', 'en-MY')).toBe('Mon')
    expect(shortWeekday('sunday', 'en-MY')).toBe('Sun')
    expect(shortWeekday('monday', 'ms-MY')).toBe('Isn')
  })
})
