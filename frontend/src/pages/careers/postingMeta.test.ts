import { describe, expect, test } from 'vitest'
import { formatPay, JOB_TYPE, JOB_TYPES, POSTING_STATUS, POSTING_STATUSES } from './postingMeta'

describe('formatPay', () => {
  test('is empty when no pay is given', () => {
    expect(formatPay(null, null)).toBe('')
    expect(formatPay(undefined, undefined)).toBe('')
  })

  test('shows one figure for a single amount or an equal range', () => {
    expect(formatPay(2500, null)).toBe('RM 2,500')
    expect(formatPay(2500, 2500)).toBe('RM 2,500')
    expect(formatPay(null, 3000)).toBe('RM 3,000')
  })

  test('shows a range', () => {
    expect(formatPay(2500, 3500)).toBe('RM 2,500 - RM 3,500')
  })

  test('keeps cents when there are any', () => {
    expect(formatPay(12.5, null)).toBe('RM 12.50')
  })
})

describe('posting meta', () => {
  test('every status and type has a label and a tone', () => {
    for (const s of POSTING_STATUSES) expect(POSTING_STATUS[s].label).toBeTruthy()
    for (const t of JOB_TYPES) expect(JOB_TYPE[t].tone).toBeTruthy()
  })
})
