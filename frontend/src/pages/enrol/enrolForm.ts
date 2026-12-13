import type { TranslationKey } from '@/lib/translations'
import type { EnrolRequest, FeePlan, FeeType, Inquiry, ParentRelationship } from '@/types'

/** The steps of Enrol a child, in order. Fees is left out for a role that cannot raise fees */
export type EnrolStep = 'child' | 'parent' | 'class' | 'fees' | 'review'

export interface FeePick {
  fee_plan_id: string
  due_date: string
}

export interface EnrolForm {
  full_name: string
  date_of_birth: string
  gender: 'male' | 'female' | ''
  photo_url: string
  parent_email: string
  parent_name: string
  parent_phone: string
  relationship: ParentRelationship
  class_id: string
  fees: FeePick[]
}

/** Field problems as translation keys, so the logic stays free of the language setting */
export type EnrolErrors = Partial<Record<keyof EnrolForm, TranslationKey>>

/** What each step shows and checks */
export interface EnrolStepProps {
  form: EnrolForm
  errors: EnrolErrors
  set: <K extends keyof EnrolForm>(key: K, value: EnrolForm[K]) => void
}

export const EMPTY_ENROL: EnrolForm = {
  full_name: '',
  date_of_birth: '',
  gender: '',
  photo_url: '',
  parent_email: '',
  parent_name: '',
  parent_phone: '',
  relationship: 'parent',
  class_id: '',
  fees: [],
}

export const STEP_LABEL: Record<EnrolStep, TranslationKey> = {
  child: 'enrolStepChild',
  parent: 'enrolStepParent',
  class: 'enrolStepClass',
  fees: 'enrolStepFees',
  review: 'enrolStepReview',
}

export function enrolSteps(canRaiseFees: boolean): EnrolStep[] {
  return canRaiseFees
    ? ['child', 'parent', 'class', 'fees', 'review']
    : ['child', 'parent', 'class', 'review']
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmail(value: string): boolean {
  return EMAIL.test(value.trim())
}

/** Today as YYYY-MM-DD in local time */
export function localToday(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA')
}

/** The problems on one step; an empty object means the step is complete */
export function stepErrors(step: EnrolStep, form: EnrolForm, today = localToday()): EnrolErrors {
  const e: EnrolErrors = {}
  if (step === 'child') {
    if (!form.full_name.trim()) e.full_name = 'required'
    if (!form.date_of_birth) e.date_of_birth = 'required'
    else if (form.date_of_birth > today) e.date_of_birth = 'enrolDobFuture'
    if (!form.gender) e.gender = 'required'
  }
  if (step === 'parent') {
    if (!form.parent_email.trim()) e.parent_email = 'required'
    else if (!isEmail(form.parent_email)) e.parent_email = 'invalidEmail'
    if (!form.parent_name.trim()) e.parent_name = 'required'
    if (!form.parent_phone.trim()) e.parent_phone = 'required'
  }
  if (step === 'class' && !form.class_id) e.class_id = 'required'
  if (step === 'fees' && form.fees.some((f) => !f.due_date)) e.fees = 'enrolFeeDueMissing'
  return e
}

/** The first step, in order, that still has problems, for a final check before saving */
export function firstIncomplete(
  steps: EnrolStep[],
  form: EnrolForm,
  today = localToday()
): { step: EnrolStep; errors: EnrolErrors } | null {
  for (const step of steps) {
    const errors = stepErrors(step, form, today)
    if (Object.keys(errors).length > 0) return { step, errors }
  }
  return null
}

/** What an enquiry already tells us. The enquiry has no email and only an age, not a birth date */
export function fromInquiry(
  inquiry: Pick<Inquiry, 'child_name' | 'parent_name' | 'phone'>
): Partial<EnrolForm> {
  return {
    full_name: inquiry.child_name.trim(),
    parent_name: inquiry.parent_name.trim(),
    parent_phone: inquiry.phone.trim(),
  }
}

// Fee types ticked on arrival, when the school has exactly one plan of that type
const DEFAULT_TYPES: FeeType[] = ['registration', 'tuition']

/** Registration and tuition are ticked by default, but only where one plan of the type leaves no guessing */
export function defaultFeePicks(plans: Pick<FeePlan, 'id' | 'type'>[], dueDate: string): FeePick[] {
  return DEFAULT_TYPES.flatMap((type) => {
    const ofType = plans.filter((p) => p.type === type)
    return ofType.length === 1 ? [{ fee_plan_id: ofType[0].id, due_date: dueDate }] : []
  })
}

export function feeTotal(plans: Pick<FeePlan, 'id' | 'amount'>[], picks: FeePick[]): number {
  return picks.reduce(
    (sum, pick) => sum + Number(plans.find((p) => p.id === pick.fee_plan_id)?.amount ?? 0),
    0
  )
}

/** The age a child reaches during an academic year, which is how class levels are set */
export function ageDuringYear(dateOfBirth: string, academicYear: string): number | null {
  const born = /^(\d{4})-/.exec(dateOfBirth)
  const year = /^(\d{4})/.exec(academicYear)
  if (!born || !year) return null
  const age = Number(year[1]) - Number(born[1])
  return age >= 0 ? age : null
}

/** The request body; null while the child has no gender, which the form check prevents */
export function toEnrolRequest(
  form: EnrolForm,
  options: { withFees: boolean; inquiryId?: string | null }
): EnrolRequest | null {
  if (!form.gender) return null
  return {
    child: {
      full_name: form.full_name.trim(),
      date_of_birth: form.date_of_birth,
      gender: form.gender,
      photo_url: form.photo_url || null,
    },
    parent: {
      full_name: form.parent_name.trim(),
      email: form.parent_email.trim().toLowerCase(),
      phone: form.parent_phone.trim(),
      relationship: form.relationship,
    },
    class_id: form.class_id,
    fees: options.withFees ? form.fees : [],
    ...(options.inquiryId ? { inquiry_id: options.inquiryId } : {}),
  }
}
