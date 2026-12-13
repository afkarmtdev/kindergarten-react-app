// Pure logic for the Enrol a child flow (POST /api/students/enrol): tested in enrol.test.ts.

import type { PermissionAction, PermissionModule, StaffAccess } from '@kindergarten/types'
import { deriveStatus } from './fees'

export interface EnrolExtras {
  /** How many fees the enrolment raises */
  fees: number
  /** Started from an enquiry, which it marks enrolled */
  inquiry: boolean
}

const has = (access: StaffAccess, module: PermissionModule, action: PermissionAction) =>
  access.is_superadmin || (access.role !== null && access.permissions[module]?.[action] === true)

/**
 * The grant an enrolment is missing, or null. Enrolling needs students create (the route rule);
 * raising fees also needs fees create, and marking the enquiry needs inquiries edit. Checked
 * before anything is written, so a refused request leaves no half-made student behind.
 * No access on the context (route tests without the middleware) means nothing is checked.
 */
export function enrolDenied(
  access: StaffAccess | undefined,
  extras: EnrolExtras
): 'fees' | 'inquiries' | null {
  if (!access) return null
  if (extras.fees > 0 && !has(access, 'fees', 'create')) return 'fees'
  if (extras.inquiry && !has(access, 'inquiries', 'edit')) return 'inquiries'
  return null
}

export interface PlanForFee {
  id: string
  name: string
  type: string
  amount: number | string
}

export interface FeePick {
  fee_plan_id: string
  due_date: string
}

/** The fee_records rows for the plans ticked in the flow, as Generate fees writes them */
export function feeRowsFromPlans(plans: PlanForFee[], picks: FeePick[], studentId: string) {
  const byId = new Map(plans.map((p) => [p.id, p]))
  return picks.flatMap((pick) => {
    const plan = byId.get(pick.fee_plan_id)
    if (!plan) return []
    const amount = Number(plan.amount)
    return [
      {
        student_id: studentId,
        type: plan.type,
        description: plan.name,
        amount_owed: amount,
        discount_amount: 0,
        amount_paid: 0,
        status: deriveStatus(amount, 0, 0),
        due_date: pick.due_date,
      },
    ]
  })
}
