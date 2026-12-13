import { describe, expect, test } from 'vitest'
import { feeBalance, isFeeDue, isFeeOverdue } from './feeStatus'

describe('feeBalance', () => {
  test('owed less discount less paid', () => {
    expect(feeBalance({ amount_owed: 350, amount_paid: 100, discount_amount: 50 })).toBe(200)
  })

  test('never negative, and reads numbers the API sent as strings', () => {
    const asSent = { amount_owed: '100.00', amount_paid: '80.00', discount_amount: '50.00' }
    expect(feeBalance(asSent as unknown as Parameters<typeof feeBalance>[0])).toBe(0)
  })
})

describe('isFeeDue and isFeeOverdue', () => {
  test('unpaid and partial records are due; paid and waived are not', () => {
    expect(isFeeDue({ status: 'unpaid' })).toBe(true)
    expect(isFeeDue({ status: 'partial' })).toBe(true)
    expect(isFeeDue({ status: 'paid' })).toBe(false)
    expect(isFeeDue({ status: 'waived' })).toBe(false)
  })

  test('overdue only when due and the due date has passed', () => {
    const today = '2026-12-13'
    expect(isFeeOverdue({ status: 'unpaid', due_date: '2026-12-12' }, today)).toBe(true)
    expect(isFeeOverdue({ status: 'unpaid', due_date: '2026-12-13' }, today)).toBe(false)
    expect(isFeeOverdue({ status: 'paid', due_date: '2026-01-01' }, today)).toBe(false)
    expect(isFeeOverdue({ status: 'partial', due_date: null }, today)).toBe(false)
  })
})
