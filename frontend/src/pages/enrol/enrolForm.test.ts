import { describe, expect, it } from 'vitest'
import {
  EMPTY_ENROL,
  ageDuringYear,
  defaultFeePicks,
  enrolSteps,
  feeTotal,
  firstIncomplete,
  fromInquiry,
  stepErrors,
  toEnrolRequest,
  type EnrolForm,
} from './enrolForm'

const TODAY = '2026-12-13'

const complete: EnrolForm = {
  ...EMPTY_ENROL,
  full_name: ' Adam Harith ',
  date_of_birth: '2022-03-14',
  gender: 'male',
  parent_email: ' Aminah@Mail.com ',
  parent_name: 'Aminah binti Yusof',
  parent_phone: '012-345 6789',
  relationship: 'guardian',
  class_id: 'c1',
  fees: [{ fee_plan_id: 'p1', due_date: TODAY }],
}

describe('enrolSteps', () => {
  it('leaves the fees step out for a role that cannot raise fees', () => {
    expect(enrolSteps(true)).toEqual(['child', 'parent', 'class', 'fees', 'review'])
    expect(enrolSteps(false)).toEqual(['child', 'parent', 'class', 'review'])
  })
})

describe('stepErrors', () => {
  it('asks for the name, birth date and gender on the child step', () => {
    expect(stepErrors('child', EMPTY_ENROL, TODAY)).toEqual({
      full_name: 'required',
      date_of_birth: 'required',
      gender: 'required',
    })
  })

  it('refuses a birth date after today', () => {
    const form = { ...complete, date_of_birth: '2026-12-14' }
    expect(stepErrors('child', form, TODAY)).toEqual({ date_of_birth: 'enrolDobFuture' })
  })

  it('checks the parent email before anything else on the parent step', () => {
    expect(stepErrors('parent', { ...complete, parent_email: 'aminah' }, TODAY)).toEqual({
      parent_email: 'invalidEmail',
    })
    expect(
      stepErrors('parent', { ...complete, parent_name: ' ', parent_phone: '' }, TODAY)
    ).toEqual({ parent_name: 'required', parent_phone: 'required' })
  })

  it('needs a class, and a due date on every ticked fee', () => {
    expect(stepErrors('class', { ...complete, class_id: '' }, TODAY)).toEqual({
      class_id: 'required',
    })
    const noDue = { ...complete, fees: [{ fee_plan_id: 'p1', due_date: '' }] }
    expect(stepErrors('fees', noDue, TODAY)).toEqual({ fees: 'enrolFeeDueMissing' })
  })

  it('lets the fees step through with nothing ticked', () => {
    expect(stepErrors('fees', { ...complete, fees: [] }, TODAY)).toEqual({})
  })
})

describe('firstIncomplete', () => {
  it('points at the earliest step with problems', () => {
    const form = { ...complete, parent_phone: '', class_id: '' }
    expect(firstIncomplete(enrolSteps(true), form, TODAY)).toEqual({
      step: 'parent',
      errors: { parent_phone: 'required' },
    })
  })

  it('is null once every step is complete', () => {
    expect(firstIncomplete(enrolSteps(true), complete, TODAY)).toBeNull()
  })
})

describe('fromInquiry', () => {
  it('carries the child name, parent name and phone across', () => {
    expect(
      fromInquiry({ child_name: ' Adam ', parent_name: 'Aminah ', phone: ' 0123456789' })
    ).toEqual({ full_name: 'Adam', parent_name: 'Aminah', parent_phone: '0123456789' })
  })
})

describe('defaultFeePicks', () => {
  it('ticks registration and tuition when each has one plan', () => {
    const plans = [
      { id: 'reg', type: 'registration' as const },
      { id: 'tui', type: 'tuition' as const },
      { id: 'uni', type: 'uniform' as const },
    ]
    expect(defaultFeePicks(plans, TODAY)).toEqual([
      { fee_plan_id: 'reg', due_date: TODAY },
      { fee_plan_id: 'tui', due_date: TODAY },
    ])
  })

  it('leaves a type unticked when there are several plans to choose from', () => {
    const plans = [
      { id: 'reg', type: 'registration' as const },
      { id: 't4', type: 'tuition' as const },
      { id: 't5', type: 'tuition' as const },
    ]
    expect(defaultFeePicks(plans, TODAY)).toEqual([{ fee_plan_id: 'reg', due_date: TODAY }])
  })
})

describe('feeTotal', () => {
  it('adds up the ticked plans and ignores a plan that has gone', () => {
    const plans = [
      { id: 'a', amount: 150 },
      { id: 'b', amount: 320.5 },
    ]
    const picks = [
      { fee_plan_id: 'a', due_date: TODAY },
      { fee_plan_id: 'b', due_date: TODAY },
      { fee_plan_id: 'gone', due_date: TODAY },
    ]
    expect(feeTotal(plans, picks)).toBe(470.5)
  })
})

describe('ageDuringYear', () => {
  it('is the academic year less the birth year', () => {
    expect(ageDuringYear('2022-03-14', '2027')).toBe(5)
    expect(ageDuringYear('', '2027')).toBeNull()
    expect(ageDuringYear('2028-01-01', '2027')).toBeNull()
  })
})

describe('toEnrolRequest', () => {
  it('trims the text, lower-cases the email and sends the enquiry', () => {
    expect(toEnrolRequest(complete, { withFees: true, inquiryId: 'q1' })).toEqual({
      child: {
        full_name: 'Adam Harith',
        date_of_birth: '2022-03-14',
        gender: 'male',
        photo_url: null,
      },
      parent: {
        full_name: 'Aminah binti Yusof',
        email: 'aminah@mail.com',
        phone: '012-345 6789',
        relationship: 'guardian',
      },
      class_id: 'c1',
      fees: [{ fee_plan_id: 'p1', due_date: TODAY }],
      inquiry_id: 'q1',
    })
  })

  it('sends no fees for a role without the fees step, and no enquiry when there is none', () => {
    const body = toEnrolRequest(complete, { withFees: false })
    expect(body?.fees).toEqual([])
    expect(body && 'inquiry_id' in body).toBe(false)
  })

  it('is null without a gender', () => {
    expect(toEnrolRequest({ ...complete, gender: '' }, { withFees: true })).toBeNull()
  })
})
