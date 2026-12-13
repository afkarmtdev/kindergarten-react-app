import { describe, test, expect } from 'vitest'
import { announcementToday, isAnnouncementExpired } from './announcementMeta'

describe('announcementToday', () => {
  test('is the UTC date, as the website and portal endpoints compute it', () => {
    // 07:30 on 14 Dec in Malaysia is still 13 Dec in UTC
    expect(announcementToday(new Date('2026-12-13T23:30:00Z'))).toBe('2026-12-13')
    expect(announcementToday(new Date('2026-12-14T00:00:00Z'))).toBe('2026-12-14')
  })
})

describe('isAnnouncementExpired', () => {
  const today = '2026-06-15'

  test('no end date never expires', () => {
    expect(isAnnouncementExpired(undefined, today)).toBe(false)
    expect(isAnnouncementExpired(null, today)).toBe(false)
    expect(isAnnouncementExpired('', today)).toBe(false)
  })

  test('the end date itself is still live; the day after is expired', () => {
    expect(isAnnouncementExpired('2026-06-15', today)).toBe(false)
    expect(isAnnouncementExpired('2026-06-16', today)).toBe(false)
    expect(isAnnouncementExpired('2026-06-14', today)).toBe(true)
  })

  test('across a year boundary', () => {
    expect(isAnnouncementExpired('2025-12-31', '2026-01-01')).toBe(true)
  })
})
