import { describe, test, expect } from 'bun:test'
import type { PermissionMap, StaffAccess } from '@kindergarten/types'
import { emptyPermissionMap } from './permissions'
import { enrolDenied, feeRowsFromPlans } from './enrol'

const access = (grant: (map: PermissionMap) => void, is_superadmin = false): StaffAccess => {
  const permissions = emptyPermissionMap()
  grant(permissions)
  return { role: { id: 'r1', name: 'Staff', key: 'staff' }, is_superadmin, permissions }
}

describe('enrolDenied', () => {
  const studentsOnly = access((m) => {
    m.students.create = true
  })

  test('a student alone needs nothing more', () => {
    expect(enrolDenied(studentsOnly, { fees: 0, inquiry: false })).toBeNull()
  })

  test('fees need fees create', () => {
    expect(enrolDenied(studentsOnly, { fees: 2, inquiry: false })).toBe('fees')
    const withFees = access((m) => {
      m.fees.create = true
    })
    expect(enrolDenied(withFees, { fees: 2, inquiry: false })).toBeNull()
  })

  test('an enquiry needs inquiries edit', () => {
    expect(enrolDenied(studentsOnly, { fees: 0, inquiry: true })).toBe('inquiries')
    const withInquiries = access((m) => {
      m.inquiries.edit = true
    })
    expect(enrolDenied(withInquiries, { fees: 0, inquiry: true })).toBeNull()
  })

  test('a superadmin and a missing access pass; a login without a role does not', () => {
    expect(
      enrolDenied(
        access(() => {}, true),
        { fees: 1, inquiry: true }
      )
    ).toBeNull()
    expect(enrolDenied(undefined, { fees: 1, inquiry: true })).toBeNull()
    const noRole = { ...access((m) => (m.fees.create = true)), role: null }
    expect(enrolDenied(noRole, { fees: 1, inquiry: false })).toBe('fees')
  })
})

describe('feeRowsFromPlans', () => {
  const plans = [
    { id: 'p1', name: 'Registration 2027', type: 'registration', amount: '250.00' },
    { id: 'p2', name: 'Tuition', type: 'tuition', amount: 380 },
  ]

  test('one unpaid record per ticked plan, with its due date', () => {
    const rows = feeRowsFromPlans(
      plans,
      [
        { fee_plan_id: 'p1', due_date: '2026-12-13' },
        { fee_plan_id: 'p2', due_date: '2027-01-01' },
      ],
      's1'
    )
    expect(rows).toEqual([
      {
        student_id: 's1',
        type: 'registration',
        description: 'Registration 2027',
        amount_owed: 250,
        discount_amount: 0,
        amount_paid: 0,
        status: 'unpaid',
        due_date: '2026-12-13',
      },
      {
        student_id: 's1',
        type: 'tuition',
        description: 'Tuition',
        amount_owed: 380,
        discount_amount: 0,
        amount_paid: 0,
        status: 'unpaid',
        due_date: '2027-01-01',
      },
    ])
  })

  test('skips a plan that is not found', () => {
    expect(
      feeRowsFromPlans(plans, [{ fee_plan_id: 'gone', due_date: '2026-12-13' }], 's1')
    ).toEqual([])
  })
})
