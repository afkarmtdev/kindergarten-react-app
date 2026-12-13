import { describe, expect, test } from 'vitest'
import { whatsappLink } from './inquiryStatus'

describe('whatsappLink', () => {
  test('a local number gets the Malaysian country code', () => {
    expect(whatsappLink('012-345 6789')).toBe('https://wa.me/60123456789')
  })

  test('a number that already has a country code is only stripped of punctuation', () => {
    expect(whatsappLink('+60 12-345 6789')).toBe('https://wa.me/60123456789')
    expect(whatsappLink('65 9123 4567')).toBe('https://wa.me/6591234567')
  })
})
