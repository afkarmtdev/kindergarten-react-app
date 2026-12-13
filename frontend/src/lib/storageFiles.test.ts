import { describe, test, expect, vi } from 'vitest'

vi.mock('@/lib/supabaseClient', () => ({ supabase: {} }))

import { storagePath } from './storageFiles'

describe('storagePath', () => {
  const base = 'https://abc.supabase.co/storage/v1/object/public/announcement-banners'

  test('the file path inside the bucket', () => {
    expect(storagePath('announcement-banners', `${base}/1765612800000-x1y2.jpg`)).toBe(
      '1765612800000-x1y2.jpg'
    )
  })

  test('keeps folders and drops a query string', () => {
    expect(storagePath('announcement-banners', `${base}/2026/a.jpg?t=1`)).toBe('2026/a.jpg')
  })

  test('empty for no link, or a link to another bucket or site', () => {
    expect(storagePath('announcement-banners', '')).toBe('')
    expect(storagePath('announcement-banners', null)).toBe('')
    expect(storagePath('announcement-banners', undefined)).toBe('')
    expect(
      storagePath(
        'announcement-banners',
        'https://abc.supabase.co/storage/v1/object/public/gallery-photos/a.jpg'
      )
    ).toBe('')
    expect(storagePath('announcement-banners', 'https://example.com/banner.jpg')).toBe('')
  })
})
