import { describe, test, expect } from 'vitest'
import { hasLocationContent, safeMapEmbedUrl } from './locationContent'

const EMPTY = { address: '', phone: '', email: '', operatingHours: null, googleMapsEmbedUrl: '' }

describe('safeMapEmbedUrl', () => {
  test('keeps the official Google embed src', () => {
    const url = 'https://www.google.com/maps/embed?pb=!1m18'
    expect(safeMapEmbedUrl(url)).toBe(url)
  })

  test('drops anything else', () => {
    expect(safeMapEmbedUrl('https://maps.app.goo.gl/abc')).toBe('')
    expect(safeMapEmbedUrl('javascript:alert(1)')).toBe('')
    expect(safeMapEmbedUrl('')).toBe('')
  })
})

describe('hasLocationContent', () => {
  test('nothing filled in: the band hides', () => {
    expect(hasLocationContent(EMPTY)).toBe(false)
  })

  test('any one field is enough', () => {
    expect(hasLocationContent({ ...EMPTY, phone: '011-3666 1759' })).toBe(true)
    expect(hasLocationContent({ ...EMPTY, address: '3, Persiaran Cempaka' })).toBe(true)
  })

  test('a map link that is not an embed does not count', () => {
    expect(hasLocationContent({ ...EMPTY, googleMapsEmbedUrl: 'https://maps.app.goo.gl/x' })).toBe(
      false
    )
  })
})
