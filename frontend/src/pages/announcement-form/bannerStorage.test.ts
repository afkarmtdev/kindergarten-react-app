import { describe, test, expect, vi } from 'vitest'

vi.mock('@/lib/supabaseClient', () => ({ supabase: {} }))

import { bannerPath } from './bannerStorage'

describe('bannerPath', () => {
  const base = 'https://abc.supabase.co/storage/v1/object/public/announcement-banners'

  test('the file path inside the bucket', () => {
    expect(bannerPath(`${base}/1765612800000-x1y2.jpg`)).toBe('1765612800000-x1y2.jpg')
  })

  test('drops a query string', () => {
    expect(bannerPath(`${base}/a.jpg?t=1`)).toBe('a.jpg')
  })

  test('empty for no link, or a link to another bucket or site', () => {
    expect(bannerPath('')).toBe('')
    expect(bannerPath(null)).toBe('')
    expect(bannerPath(undefined)).toBe('')
    expect(
      bannerPath('https://abc.supabase.co/storage/v1/object/public/gallery-photos/a.jpg')
    ).toBe('')
    expect(bannerPath('https://example.com/banner.jpg')).toBe('')
  })
})
