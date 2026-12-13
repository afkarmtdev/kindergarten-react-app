// ─── Fees ─────────────────────────────────────────────────────────────────────
// Fee Plans + Fee Records.
// Exports two Hono apps: feePlans (mounted at /api/fee-plans) and fees
// (mounted at /api/fees).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { deriveStatus, monthRange } from '../lib/fees'
import { generateNextNumber } from './documentNumbering'
import { auditCreate, auditUpdate, auditDelete } from '../lib/audit'
import { logger } from '../lib/logger'
import { activeParent, type ParentLink } from '../lib/parentLinks'
import {
  batchLabel,
  batchOn,
  feeInBatch,
  inBatchDuring,
  loadEnrolmentSpans,
} from '../lib/enrolments'
import { sortFields, listOrderings, bulkIdsSchema } from '../lib/listQuery'
import { isValidUUID } from '../lib/validation'

// Flatten nested classrooms + parent_students joins on a student sub-object
function flattenStudentClass(
  s:
    | ({
        classrooms?: { name?: string; academic_year?: string } | null
        parent_students?: ParentLink<{ full_name?: string }>[]
      } & Record<string, unknown>)
    | null
    | undefined
): Record<string, unknown> | null {
  if (!s) return null
  const { classrooms, parent_students, ...rest } = s
  return {
    ...rest,
    class_name: classrooms?.name ? `${classrooms.name} (${classrooms.academic_year ?? ''})` : null,
    parent_name: activeParent(parent_students)?.full_name ?? null,
  }
}

type StudentSubrow = Parameters<typeof flattenStudentClass>[0]

type FeeRow = Record<string, unknown> & {
  student_id?: string | null
  due_date?: string | null
  created_at?: string | null
  students?: StudentSubrow
}

/** The day a fee record belongs to: when it is due, else when it was raised. */
const feeDay = (r: FeeRow) => r.due_date ?? (r.created_at ?? '').slice(0, 10)

/**
 * Flattens each record's student and sets class_name to the batch the student was in on
 * the record's day, so a 2026 receipt reprinted in 2027 still says the 2026 class. A
 * student with no recorded history keeps the current class.
 */
async function withBatchOnDate<T extends FeeRow>(rows: T[]) {
  const spans = await loadEnrolmentSpans(rows.map((r) => r.student_id ?? ''))
  return rows.map((r) => {
    const student = flattenStudentClass(r.students)
    const label = batchLabel(batchOn(spans.get(r.student_id ?? '') ?? [], feeDay(r)))
    return { ...r, students: student && label ? { ...student, class_name: label } : student }
  })
}

// ── Zod schemas ───────────────────────────────────────────────────────────────
const feeTypeEnum = z.enum(['tuition', 'activity', 'uniform', 'registration', 'other'])

const planSchema = z.object({
  name: z.string().min(1),
  type: feeTypeEnum.default('tuition'),
  amount: z.number().positive(),
  description: z.string().optional(),
})

const recordSchema = z.object({
  student_id: z.string().uuid(),
  type: feeTypeEnum.default('tuition'),
  description: z.string().min(1),
  amount_owed: z.number().positive(),
  discount_amount: z.number().min(0).default(0),
  discount_reason: z.string().optional(),
  due_date: z.string().optional(),
})

const generateSchema = z.object({
  fee_plan_id: z.string().uuid().optional(),
  type: feeTypeEnum.optional(),
  amount: z.number().positive().optional(),
  description: z.string().optional(),
  target_class_id: z.string().uuid().optional(), // classroom UUID; omit for all students
  due_date: z.string().optional(),
})

const paymentSchema = z.object({
  amount: z.number().positive(),
  payment_proof_url: z.string().url().nullable().optional(),
})

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['unpaid', 'partial', 'paid', 'waived', '']).optional(),
  month: z.string().optional(), // YYYY-MM
  class_id: z.preprocess((v) => (!v ? undefined : v), z.string().uuid().optional()),
  ...sortFields([
    'due_date',
    'type',
    'description',
    'amount_owed',
    'amount_paid',
    'discount_amount',
    'status',
    'receipt_number',
    'created_at',
  ]),
})

// ═════════════════════════════════════════════════════════════════════════════
// Fee Plans
// ═════════════════════════════════════════════════════════════════════════════
export const feePlans = new Hono()

feePlans.get(
  '/',
  zValidator(
    'query',
    z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(9),
      search: z.string().optional(),
      type: feeTypeEnum.or(z.literal('')).optional(),
      ...sortFields(['name', 'type', 'amount', 'created_at']),
    })
  ),
  async (c) => {
    const { page, limit, search, type, sort, order } = c.req.valid('query')
    const from = (page - 1) * limit
    const to = from + limit - 1

    let query = supabase
      .from('fee_plans')
      .select('*', { count: 'exact' })
      .is('deleted_at', null)
      .range(from, to)

    for (const [column, options] of listOrderings(sort, order, [
      ['created_at', { ascending: false }],
    ])) {
      query = query.order(column, options)
    }

    if (search) query = query.ilike('name', `%${search}%`)
    if (type) query = query.eq('type', type)

    const { data, error, count } = await query
    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch fee plans')
      return c.json({ error: 'Failed to fetch fee plans' }, 500)
    }
    return c.json({
      data: data ?? [],
      meta: { total: count ?? 0, page, limit, totalPages: Math.ceil((count ?? 0) / limit) },
    })
  }
)

// POST /api/fee-plans/bulk-delete — soft delete up to 100 plans
feePlans.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('fee_plans')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete fee plans')
    return c.json({ error: 'Failed to delete fee plans' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// GET /api/fee-plans/:id — one plan, for the edit page
feePlans.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('fee_plans')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()
  if (error || !data) return c.json({ error: 'Fee plan not found' }, 404)
  return c.json(data)
})

feePlans.post('/', zValidator('json', planSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('fee_plans')
    .insert({ ...body, ...auditCreate(c) })
    .select()
    .single()
  if (error) {
    logger.error({ error: error.message }, 'Failed to create fee plan')
    return c.json({ error: 'Failed to create fee plan' }, 500)
  }
  return c.json(data, 201)
})

feePlans.put('/:id', zValidator('json', planSchema.partial()), async (c) => {
  const { id } = c.req.param()
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('fee_plans')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .select()
    .single()
  if (error) {
    logger.error({ error: error.message }, 'Failed to update fee plan')
    return c.json({ error: 'Failed to update fee plan' }, 500)
  }
  return c.json(data)
})

feePlans.delete('/:id', async (c) => {
  const { id } = c.req.param()
  const { error } = await supabase
    .from('fee_plans')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)
  if (error) {
    logger.error({ error: error.message }, 'Failed to delete fee plan')
    return c.json({ error: 'Failed to delete fee plan' }, 500)
  }
  return c.json({ message: 'Fee plan deleted' })
})

// ═════════════════════════════════════════════════════════════════════════════
// Fee Records
// ═════════════════════════════════════════════════════════════════════════════
const fees = new Hono()

// ── Static paths MUST come before /:id ───────────────────────────────────────

// GET /api/fees/summary?month=YYYY-MM
fees.get(
  '/summary',
  zValidator(
    'query',
    z.object({
      month: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional(),
    })
  ),
  async (c) => {
    const { month } = c.req.valid('query')

    let startDate: string | null = null
    let endDate: string | null = null
    if (month) {
      const { start, end } = monthRange(month)
      startDate = start
      endDate = end
    }

    const { data, error } = await supabase.rpc('dashboard_fees_summary', {
      p_start_date: startDate,
      p_end_date: endDate,
    })

    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch fees summary')
      return c.json({ error: 'Failed to fetch fees summary' }, 500)
    }
    return c.json(data ?? { total_owed: 0, total_paid: 0, total_outstanding: 0, overdue_count: 0 })
  }
)

// GET /api/fees/trend?months=6
fees.get(
  '/trend',
  zValidator(
    'query',
    z.object({
      months: z.coerce.number().int().min(1).max(12).default(6),
    })
  ),
  async (c) => {
    const { months } = c.req.valid('query')

    const now = new Date()
    const startMonth = new Date(now.getFullYear(), now.getMonth() - months + 1, 1)
    const startDate = startMonth.toISOString().split('T')[0]
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    const endDate = endOfMonth.toISOString().split('T')[0]

    const { data, error } = await supabase.rpc('dashboard_fees_trend', {
      p_start_date: startDate,
      p_end_date: endDate,
    })

    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch fees trend')
      return c.json({ error: 'Failed to fetch fees trend' }, 500)
    }
    return c.json(data ?? [])
  }
)

// Wrap a value in double-quotes and prefix with ' if it starts with a formula trigger
// character (=, +, -, @, tab, CR) to prevent CSV formula injection in Excel/LibreOffice.
function csvStr(v: string | null | undefined): string {
  const s = String(v ?? '').replace(/"/g, '""')
  return `"${/^[=+\-@\t\r]/.test(s) ? `'${s}` : s}"`
}

// GET /api/fees/export?month=YYYY-MM
fees.get('/export', async (c) => {
  const month = c.req.query('month')

  let query = supabase
    .from('fee_records')
    .select('*, students(full_name, classrooms(name, academic_year))')
    .is('deleted_at', null)
    .order('due_date', { ascending: true })

  if (month) {
    const { start, end } = monthRange(month)
    query = query.gte('due_date', start).lte('due_date', end)
  }

  const { data, error } = await query
  if (error) {
    logger.error({ error: error.message }, 'Failed to export fees')
    return c.json({ error: 'Failed to export fees' }, 500)
  }

  const header =
    'Student Name,Class,Type,Description,Due Date,Amount Owed,Discount,Amount Paid,Status,Receipt Number'
  const spans = await loadEnrolmentSpans((data ?? []).map((r) => r.student_id))
  const rows = (data ?? []).map((r) => {
    const s = r.students as { full_name?: string; classrooms?: { name?: string } | null } | null
    // The class on the fee's own date; the current class when no history is recorded
    const then = batchOn(spans.get(r.student_id) ?? [], feeDay(r))
    return [
      csvStr(s?.full_name),
      csvStr(then?.class_name ?? s?.classrooms?.name),
      csvStr(r.type),
      csvStr(r.description),
      csvStr(r.due_date),
      Number(r.amount_owed).toFixed(2),
      Number(r.discount_amount).toFixed(2),
      Number(r.amount_paid).toFixed(2),
      csvStr(r.status),
      csvStr(r.receipt_number),
    ].join(',')
  })

  const csv = [header, ...rows].join('\n')
  return c.body(csv, 200, {
    'Content-Type': 'text/csv',
    'Content-Disposition': `attachment; filename="fees-${month ?? 'all'}.csv"`,
  })
})

// GET /api/fees/statement/:studentId?year=YYYY
// TODO: Add per-student ownership check before introducing parent-scoped JWTs (IDOR risk).
fees.get('/statement/:studentId', async (c) => {
  const { studentId } = c.req.param()
  const year = c.req.query('year') ?? new Date().getFullYear().toString()

  const [{ data: student }, { data: records, error }] = await Promise.all([
    supabase
      .from('students')
      .select(
        'full_name, classrooms(name, academic_year), date_of_birth, parent_students(deleted_at, parents(full_name, deleted_at))'
      )
      .eq('id', studentId)
      .is('deleted_at', null)
      .single(),
    supabase
      .from('fee_records')
      .select('*')
      .eq('student_id', studentId)
      .is('deleted_at', null)
      .gte('created_at', `${year}-01-01`)
      .lt('created_at', `${Number(year) + 1}-01-01`)
      .order('due_date', { ascending: true }),
  ])

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch fee statement')
    return c.json({ error: 'Failed to fetch fee statement' }, 500)
  }

  const total_paid = (records ?? []).reduce((s, r) => s + Number(r.amount_paid), 0)
  // A statement for a past year names the class of that year, not today's
  const flat = flattenStudentClass(student as StudentSubrow)
  const today = new Date().toISOString().slice(0, 10)
  const yearEnd = `${year}-12-31`
  const spans = await loadEnrolmentSpans(flat ? [studentId] : [])
  const then = batchLabel(batchOn(spans.get(studentId) ?? [], yearEnd < today ? yearEnd : today))
  return c.json({
    student: flat && then ? { ...flat, class_name: then } : flat,
    records: records ?? [],
    year,
    total_paid,
  })
})

// POST /api/fees/generate
fees.post('/generate', zValidator('json', generateSchema), async (c) => {
  const body = c.req.valid('json')

  let feeType = body.type
  let feeAmount = body.amount
  let feeDesc = body.description

  if (body.fee_plan_id) {
    const { data: plan } = await supabase
      .from('fee_plans')
      .select('*')
      .eq('id', body.fee_plan_id)
      .is('deleted_at', null)
      .single()
    if (!plan) return c.json({ error: 'Fee plan not found' }, 404)
    feeType = feeType ?? plan.type
    feeAmount = feeAmount ?? Number(plan.amount)
    feeDesc = feeDesc ?? plan.name
  }

  if (!feeType || !feeAmount) {
    return c.json({ error: 'Type and amount are required when not using a fee plan' }, 400)
  }

  let studentQuery = supabase.from('students').select('id, full_name').is('deleted_at', null)
  studentQuery = studentQuery.eq('status', 'active')
  if (body.target_class_id) {
    studentQuery = studentQuery.eq('class_id', body.target_class_id)
  }

  const { data: students, error: studentsError } = await studentQuery
  if (studentsError) {
    logger.error({ error: studentsError.message }, 'Failed to fetch students for fee generation')
    return c.json({ error: 'Failed to generate fees' }, 500)
  }
  if (!students || students.length === 0) {
    return c.json({ error: 'No students found for the selected target' }, 400)
  }

  const records = students.map((student) => ({
    student_id: student.id,
    type: feeType,
    description: feeDesc ?? `${feeType} fee`,
    amount_owed: feeAmount,
    amount_paid: 0,
    discount_amount: 0,
    status: 'unpaid',
    due_date: body.due_date ?? null,
    ...auditCreate(c),
  }))

  const { data, error } = await supabase.from('fee_records').insert(records).select()
  if (error) {
    logger.error({ error: error.message }, 'Failed to generate fees')
    return c.json({ error: 'Failed to generate fees' }, 500)
  }
  return c.json({ created: data?.length ?? 0 }, 201)
})

// GET /api/fees
fees.get('/', zValidator('query', listSchema), async (c) => {
  const { page, limit, search, status, month, class_id, sort, order } = c.req.valid('query')

  // Resolve student ID filter from search/class_id
  let studentIdFilter: string[] | null = null
  if (search || class_id) {
    let q = supabase.from('students').select('id').is('deleted_at', null)
    if (search) q = q.ilike('full_name', `%${search}%`)
    if (class_id) q = q.eq('class_id', class_id)
    const { data: matched } = await q
    studentIdFilter = matched?.map((s) => s.id) ?? []
    if (studentIdFilter.length === 0) {
      return c.json({ data: [], meta: { total: 0, page, limit, totalPages: 0 } })
    }
  }

  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('fee_records')
    .select(
      '*, students(full_name, classrooms(name, academic_year), photo_url, parent_students(deleted_at, parents(full_name, deleted_at)))',
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .range(from, to)

  for (const [column, options] of listOrderings(sort, order, [
    ['due_date', { ascending: false }],
    ['created_at', { ascending: false }],
  ])) {
    query = query.order(column, options)
  }

  if (studentIdFilter) query = query.in('student_id', studentIdFilter)
  if (status) query = query.eq('status', status)
  if (month) {
    const { start, end } = monthRange(month)
    query = query.gte('due_date', start).lte('due_date', end)
  }

  const { data, error, count } = await query
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch fee records')
    return c.json({ error: 'Failed to fetch fee records' }, 500)
  }
  return c.json({
    data: await withBatchOnDate((data ?? []) as FeeRow[]),
    meta: { total: count ?? 0, page, limit, totalPages: Math.ceil((count ?? 0) / limit) },
  })
})

// POST /api/fees
fees.post('/', zValidator('json', recordSchema), async (c) => {
  const raw = c.req.valid('json')
  const body = sanitiseStrings({ ...raw })
  const status = deriveStatus(Number(body.amount_owed), 0, Number(body.discount_amount ?? 0))
  const { data, error } = await supabase
    .from('fee_records')
    .insert({ ...body, amount_paid: 0, status, ...auditCreate(c) })
    .select(
      '*, students(full_name, classrooms(name, academic_year), photo_url, parent_students(deleted_at, parents(full_name, deleted_at)))'
    )
    .single()
  if (error) {
    logger.error({ error: error.message }, 'Failed to create fee record')
    return c.json({ error: 'Failed to create fee record' }, 500)
  }
  const [created] = await withBatchOnDate([data as FeeRow])
  return c.json(created, 201)
})

// POST /api/fees/bulk-delete — soft delete up to 100 records; only unpaid ones go
fees.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('fee_records')
    .update(auditDelete(c))
    .in('id', ids)
    // A record with money against it is kept, as in DELETE /:id
    .eq('status', 'unpaid')
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete fee records')
    return c.json({ error: 'Failed to delete fee records' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// GET /api/fees/class-sheet?class_id=...&month=YYYY-MM
// One batch's fees for a month. A fee belongs to the batch the student was in on its due date,
// and the sheet lists every student who was in the batch at some point that month, so a child
// who moved up keeps their old fees on the old sheet.
fees.get(
  '/class-sheet',
  zValidator(
    'query',
    z.object({
      class_id: z.string().uuid(),
      month: z.string().regex(/^\d{4}-\d{2}$/),
    })
  ),
  async (c) => {
    const { class_id, month } = c.req.valid('query')
    const { start, end } = monthRange(month)

    // The batch, for the report header: "Rose (2026)"
    const { data: classroom } = await supabase
      .from('classrooms')
      .select('name, academic_year')
      .eq('id', class_id)
      .is('deleted_at', null)
      .single()
    const class_name = classroom?.name ? `${classroom.name} (${classroom.academic_year ?? ''})` : ''
    const empty = {
      class_name,
      month,
      students: [],
      totals: { amount_owed: 0, amount_paid: 0, balance: 0 },
    }

    // Everyone who ever had a stay in this batch, plus anyone placed in it today
    const { data: stays, error: staysError } = await supabase
      .from('student_enrolments')
      .select('student_id')
      .eq('class_id', class_id)
      .is('deleted_at', null)
    if (staysError) {
      logger.error({ error: staysError.message }, 'Failed to fetch batch history for class sheet')
      return c.json({ error: 'Failed to fetch class sheet' }, 500)
    }
    const pastIds = [...new Set((stays ?? []).map((r) => r.student_id as string))]

    // Both are UUIDs from the validator and the database, never user text
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id, full_name, class_id')
      .is('deleted_at', null)
      .or(
        pastIds.length > 0
          ? `class_id.eq.${class_id},id.in.(${pastIds.join(',')})`
          : `class_id.eq.${class_id}`
      )
      .order('full_name', { ascending: true })

    if (studentsError) {
      logger.error({ error: studentsError.message }, 'Failed to fetch students for class sheet')
      return c.json({ error: 'Failed to fetch class sheet' }, 500)
    }
    if (!students || students.length === 0) return c.json(empty)

    const studentIds = students.map((s) => s.id)

    const { data: records, error: recordsError } = await supabase
      .from('fee_records')
      .select(
        'id, student_id, description, type, due_date, amount_owed, discount_amount, amount_paid, status'
      )
      .in('student_id', studentIds)
      .is('deleted_at', null)
      .gte('due_date', start)
      .lte('due_date', end)
      .order('due_date', { ascending: true })

    if (recordsError) {
      logger.error({ error: recordsError.message }, 'Failed to fetch fee records for class sheet')
      return c.json({ error: 'Failed to fetch class sheet' }, 500)
    }

    const spans = await loadEnrolmentSpans(studentIds)
    const currentClass = new Map(students.map((s) => [s.id, (s.class_id as string | null) ?? null]))

    // Keep the fees that were raised while the student was in this batch
    const kept = (records ?? []).filter((r) =>
      feeInBatch(
        spans.get(r.student_id) ?? [],
        class_id,
        r.due_date as string,
        currentClass.get(r.student_id) ?? null
      )
    )
    const recordsByStudent = new Map<string, typeof kept>()
    for (const r of kept) {
      recordsByStudent.set(r.student_id, [...(recordsByStudent.get(r.student_id) ?? []), r])
    }

    const studentRows = students
      .filter(
        (s) =>
          recordsByStudent.has(s.id) ||
          inBatchDuring(spans.get(s.id) ?? [], class_id, start, end, currentClass.get(s.id) ?? null)
      )
      .map((s) => ({
        student_id: s.id,
        student_name: s.full_name,
        records: (recordsByStudent.get(s.id) ?? []).map((r) => ({
          id: r.id,
          description: r.description,
          type: r.type,
          due_date: r.due_date,
          amount_owed: Number(r.amount_owed),
          discount_amount: Number(r.discount_amount),
          amount_paid: Number(r.amount_paid),
          status: r.status,
        })),
      }))

    const totals = {
      amount_owed: kept.reduce((sum, r) => sum + Number(r.amount_owed), 0),
      amount_paid: kept.reduce((sum, r) => sum + Number(r.amount_paid), 0),
      balance: kept.reduce(
        (sum, r) =>
          sum + (Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid)),
        0
      ),
    }

    return c.json({ class_name, month, students: studentRows, totals })
  }
)

// GET /api/fees/monthly-report?month=YYYY-MM
fees.get(
  '/monthly-report',
  zValidator(
    'query',
    z.object({
      month: z.string().regex(/^\d{4}-\d{2}$/),
    })
  ),
  async (c) => {
    const { month } = c.req.valid('query')
    const { start, end } = monthRange(month)

    const { data: records, error } = await supabase
      .from('fee_records')
      .select(
        'id, student_id, type, description, amount_owed, discount_amount, amount_paid, status, due_date, students(full_name, classrooms(name, academic_year))'
      )
      .is('deleted_at', null)
      .gte('due_date', start)
      .lte('due_date', end)

    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch monthly report')
      return c.json({ error: 'Failed to fetch monthly report' }, 500)
    }

    // Each fee is counted under the batch the student was in on its due date
    type MonthlyRow = FeeRow & {
      student_id: string
      type: string
      description: string
      amount_owed: number | string
      discount_amount: number | string
      amount_paid: number | string
      status: string
      due_date: string
    }
    // The client types the joined student as an array; at runtime it is one object
    const all = await withBatchOnDate((records ?? []) as unknown as MonthlyRow[])
    const classOf = (r: (typeof all)[number]) =>
      (r.students?.class_name as string | null | undefined) ?? null

    // Overall totals
    const totalCharged = all.reduce((s, r) => s + Number(r.amount_owed), 0)
    const totalCollected = all.reduce((s, r) => s + Number(r.amount_paid), 0)
    const totalOutstanding = all
      .filter((r) => r.status !== 'paid' && r.status !== 'waived')
      .reduce(
        (s, r) => s + (Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid)),
        0
      )

    // By class
    const byClassMap: Record<
      string,
      {
        student_ids: Set<string>
        charged: number
        collected: number
        discount: number
        outstanding: number
        unpaid_count: number
        partial_count: number
      }
    > = {}

    for (const r of all) {
      const cls = classOf(r) ?? 'Unknown'
      if (!byClassMap[cls]) {
        byClassMap[cls] = {
          student_ids: new Set(),
          charged: 0,
          collected: 0,
          discount: 0,
          outstanding: 0,
          unpaid_count: 0,
          partial_count: 0,
        }
      }
      byClassMap[cls].student_ids.add(r.student_id)
      byClassMap[cls].charged += Number(r.amount_owed)
      byClassMap[cls].collected += Number(r.amount_paid)
      byClassMap[cls].discount += Number(r.discount_amount)
      if (r.status !== 'paid' && r.status !== 'waived') {
        byClassMap[cls].outstanding +=
          Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid)
      }
      if (r.status === 'unpaid') byClassMap[cls].unpaid_count++
      if (r.status === 'partial') byClassMap[cls].partial_count++
    }

    const by_class = Object.entries(byClassMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([class_name, v]) => ({
        class_name,
        student_count: v.student_ids.size,
        charged: v.charged,
        collected: v.collected,
        discount: v.discount,
        outstanding: v.outstanding,
        unpaid_count: v.unpaid_count,
        partial_count: v.partial_count,
      }))

    // By type
    const byTypeMap: Record<string, { charged: number; collected: number; outstanding: number }> =
      {}
    for (const r of all) {
      if (!byTypeMap[r.type]) byTypeMap[r.type] = { charged: 0, collected: 0, outstanding: 0 }
      byTypeMap[r.type].charged += Number(r.amount_owed)
      byTypeMap[r.type].collected += Number(r.amount_paid)
      if (r.status !== 'paid' && r.status !== 'waived') {
        byTypeMap[r.type].outstanding +=
          Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid)
      }
    }

    const by_type = Object.entries(byTypeMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([type, v]) => ({ type, ...v }))

    // Outstanding accounts
    const outstanding_accounts = all
      .filter((r) => r.status === 'unpaid' || r.status === 'partial')
      .map((r) => {
        return {
          student_name: (r.students?.full_name as string | undefined) ?? '-',
          class_name: classOf(r) ?? '-',
          description: r.description,
          due_date: r.due_date,
          amount_owed: Number(r.amount_owed),
          amount_paid: Number(r.amount_paid),
          balance: Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid),
        }
      })
      .sort(
        (a, b) =>
          a.class_name.localeCompare(b.class_name) || a.student_name.localeCompare(b.student_name)
      )

    return c.json({
      month,
      totals: {
        charged: totalCharged,
        collected: totalCollected,
        outstanding: totalOutstanding,
        record_count: all.length,
      },
      by_class,
      by_type,
      outstanding_accounts,
    })
  }
)

// GET /api/fees/annual-report?year=YYYY
fees.get(
  '/annual-report',
  zValidator(
    'query',
    z.object({
      year: z.coerce.number().int().min(2020).max(2099).default(new Date().getFullYear()),
    })
  ),
  async (c) => {
    const { year } = c.req.valid('query')

    const { data, error } = await supabase
      .from('fee_records')
      .select('id, type, amount_owed, amount_paid, discount_amount, status, due_date, created_at')
      .is('deleted_at', null)
      .gte('due_date', `${year}-01-01`)
      .lte('due_date', `${year}-12-31`)

    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch annual report')
      return c.json({ error: 'Failed to fetch annual report' }, 500)
    }

    const records = data ?? []
    const today = new Date().toISOString().split('T')[0]

    // Group by type
    const byTypeMap: Record<
      string,
      { total_owed: number; total_paid: number; total_discounts: number; outstanding: number }
    > = {}

    for (const r of records) {
      if (!byTypeMap[r.type]) {
        byTypeMap[r.type] = { total_owed: 0, total_paid: 0, total_discounts: 0, outstanding: 0 }
      }
      byTypeMap[r.type].total_owed += Number(r.amount_owed)
      byTypeMap[r.type].total_paid += Number(r.amount_paid)
      byTypeMap[r.type].total_discounts += Number(r.discount_amount)
      if (r.status !== 'paid' && r.status !== 'waived') {
        byTypeMap[r.type].outstanding +=
          Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid)
      }
    }

    const by_type = Object.entries(byTypeMap).map(([type, v]) => ({ type, ...v }))

    const total_owed = records.reduce((s, r) => s + Number(r.amount_owed), 0)
    const total_paid = records.reduce((s, r) => s + Number(r.amount_paid), 0)
    const total_discounts = records.reduce((s, r) => s + Number(r.discount_amount), 0)
    const outstanding = records
      .filter((r) => r.status !== 'paid' && r.status !== 'waived')
      .reduce(
        (s, r) => s + (Number(r.amount_owed) - Number(r.discount_amount) - Number(r.amount_paid)),
        0
      )
    const record_count = records.length
    const paid_count = records.filter((r) => r.status === 'paid').length
    const overdue_count = records.filter(
      (r) => (r.status === 'unpaid' || r.status === 'partial') && r.due_date && r.due_date < today
    ).length

    return c.json({
      year,
      by_type,
      totals: {
        total_owed,
        total_paid,
        total_discounts,
        outstanding,
        record_count,
        paid_count,
        overdue_count,
      },
    })
  }
)

// GET /api/fees/:id
fees.get('/:id', async (c) => {
  const { id } = c.req.param()
  const { data, error } = await supabase
    .from('fee_records')
    .select(
      '*, students(full_name, classrooms(name, academic_year), photo_url, parent_students(deleted_at, parents(full_name, deleted_at)))'
    )
    .eq('id', id)
    .is('deleted_at', null)
    .single()
  if (error || !data) return c.json({ error: 'Fee record not found' }, 404)
  const [record] = await withBatchOnDate([data as FeeRow])
  return c.json(record)
})

// PUT /api/fees/:id/payment
fees.put('/:id/payment', zValidator('json', paymentSchema), async (c) => {
  const { id } = c.req.param()
  const { amount, payment_proof_url } = c.req.valid('json')

  const { data: record, error: fetchError } = await supabase
    .from('fee_records')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()
  if (fetchError || !record) return c.json({ error: 'Fee record not found' }, 404)

  const balance =
    Number(record.amount_owed) - Number(record.discount_amount) - Number(record.amount_paid)
  if (amount > balance + 0.001) {
    return c.json(
      { error: `Payment amount exceeds outstanding balance of RM ${balance.toFixed(2)}` },
      400
    )
  }

  const newAmountPaid = Number(record.amount_paid) + amount
  const newStatus = deriveStatus(
    Number(record.amount_owed),
    newAmountPaid,
    Number(record.discount_amount)
  )

  let receiptNumber: string
  try {
    receiptNumber = await generateNextNumber('receipt')
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Receipt numbering error'
    return c.json({ error: msg }, 400)
  }

  const { data, error } = await supabase
    .from('fee_records')
    .update({
      amount_paid: newAmountPaid,
      status: newStatus,
      receipt_number: receiptNumber,
      paid_at: newStatus === 'paid' ? new Date().toISOString() : record.paid_at,
      ...(payment_proof_url !== undefined ? { payment_proof_url } : {}),
      ...auditUpdate(c),
    })
    .eq('id', id)
    .select(
      '*, students(full_name, classrooms(name, academic_year), photo_url, parent_students(deleted_at, parents(full_name, deleted_at)))'
    )
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to record payment')
    return c.json({ error: 'Failed to record payment' }, 500)
  }
  const [paid] = await withBatchOnDate([data as FeeRow])
  return c.json({ ...paid, this_payment: amount })
})

// GET /api/fees/:id/proof-url — generate a signed URL for the payment proof
fees.get('/:id/proof-url', async (c) => {
  const { id } = c.req.param()
  const { data: record, error } = await supabase
    .from('fee_records')
    .select('payment_proof_url')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !record?.payment_proof_url) return c.json({ error: 'Not found' }, 404)

  // If it's already a full URL (legacy), return as-is
  if (record.payment_proof_url.startsWith('http')) {
    return c.json({ url: record.payment_proof_url })
  }

  const { data: signed, error: signError } = await supabase.storage
    .from('payment-proofs')
    .createSignedUrl(record.payment_proof_url, 3600)

  if (signError || !signed?.signedUrl) {
    logger.error({ error: signError?.message }, 'Failed to generate signed URL')
    return c.json({ error: 'Failed to generate proof URL' }, 500)
  }

  return c.json({ url: signed.signedUrl })
})

// PUT /api/fees/:id
fees.put(
  '/:id',
  zValidator('json', recordSchema.omit({ student_id: true }).partial()),
  async (c) => {
    const { id } = c.req.param()
    const raw = c.req.valid('json')
    const body = sanitiseStrings({ ...raw })

    // Fetch existing to recalculate status
    const { data: existing } = await supabase
      .from('fee_records')
      .select('amount_owed, amount_paid, discount_amount')
      .eq('id', id)
      .is('deleted_at', null)
      .single()
    if (!existing) return c.json({ error: 'Fee record not found' }, 404)

    const newOwed =
      body.amount_owed !== undefined ? Number(body.amount_owed) : Number(existing.amount_owed)
    const newDiscount =
      body.discount_amount !== undefined
        ? Number(body.discount_amount)
        : Number(existing.discount_amount)
    const status = deriveStatus(newOwed, Number(existing.amount_paid), newDiscount)

    const { data, error } = await supabase
      .from('fee_records')
      .update({ ...body, status, ...auditUpdate(c) })
      .eq('id', id)
      .select(
        '*, students(full_name, classrooms(name, academic_year), photo_url, parent_students(deleted_at, parents(full_name, deleted_at)))'
      )
      .single()

    if (error) {
      logger.error({ error: error.message }, 'Failed to update fee record')
      return c.json({ error: 'Failed to update fee record' }, 500)
    }
    const [updated] = await withBatchOnDate([data as FeeRow])
    return c.json(updated)
  }
)

// DELETE /api/fees/:id — only unpaid records can be deleted
fees.delete('/:id', async (c) => {
  const { id } = c.req.param()
  const { data: record } = await supabase
    .from('fee_records')
    .select('status')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (!record) return c.json({ error: 'Fee record not found' }, 404)
  if (record.status !== 'unpaid') {
    return c.json({ error: 'Only unpaid records can be deleted' }, 400)
  }

  const { error } = await supabase.from('fee_records').update(auditDelete(c)).eq('id', id)
  if (error) {
    logger.error({ error: error.message }, 'Failed to delete fee record')
    return c.json({ error: 'Failed to delete fee record' }, 500)
  }
  return c.json({ message: 'Fee record deleted' })
})

export default fees
