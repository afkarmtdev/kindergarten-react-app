import { Hono, type Context } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditUpsert, auditDelete } from '../lib/audit'
import { logger } from '../lib/logger'
import { isValidUUID } from '../lib/validation'
import { sortFields, listOrderings, type Ordering } from '../lib/listQuery'
import { mergeReport, REPORT_FIELDS } from '../lib/dailyReports'

const dailyReports = new Hono()

const DATE = /^\d{4}-\d{2}-\d{2}$/
const dateSchema = z.string().regex(DATE)

const reportFields = {
  meals_eaten: z.enum(['all', 'most', 'some', 'none']).nullable().optional(),
  nap_minutes: z.number().int().min(0).max(480).nullable().optional(),
  toilet_count: z.number().int().min(0).max(30).nullable().optional(),
  mood: z.enum(['happy', 'okay', 'tired', 'upset']).nullable().optional(),
  activity_note: z.string().max(1000).nullable().optional(),
  photo_url: z.string().url().nullable().optional(),
}
const reportSchema = z.object(reportFields)

const querySchema = z.object({
  date: dateSchema,
  class_id: z.string().uuid().optional().or(z.literal('')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().optional(),
  /** filled: a report saved for the day. empty: none yet */
  filled: z.enum(['filled', 'empty', '']).optional(),
  ...sortFields(['full_name']),
})

const STUDENTS_ORDER: Ordering[] = [['full_name', { ascending: true }]]

const emptyPage = (page: number, limit: number) => ({
  data: [],
  meta: { total: 0, page, limit, totalPages: 0 },
})

// GET /api/daily-reports?date=YYYY-MM-DD&class_id&search&filled&sort&order
// The day sheet: every active child (one page of them) with their report for the day, or null
dailyReports.get('/', zValidator('query', querySchema), async (c) => {
  const { date, class_id, page, limit, search, filled, sort, order } = c.req.valid('query')

  // Which children already have a report that day, for the Filled and Not filled tabs
  let filledIds: string[] = []
  if (filled) {
    const { data: dayReports, error } = await supabase
      .from('daily_reports')
      .select('student_id')
      .eq('report_date', date)
      .is('deleted_at', null)
    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch daily report ids')
      return c.json({ error: 'Failed to fetch daily reports' }, 500)
    }
    filledIds = (dayReports ?? []).map((r) => r.student_id as string)
    if (filled === 'filled' && filledIds.length === 0) return c.json(emptyPage(page, limit))
  }

  let studentQuery = supabase
    .from('students')
    .select('id, full_name, classrooms(name), photo_url', { count: 'exact' })
    .is('deleted_at', null)
    .eq('status', 'active')

  for (const [column, options] of listOrderings(sort, order, STUDENTS_ORDER)) {
    studentQuery = studentQuery.order(column, options)
  }
  if (class_id) studentQuery = studentQuery.eq('class_id', class_id)
  if (search) studentQuery = studentQuery.ilike('full_name', `%${search}%`)
  if (filled === 'filled') studentQuery = studentQuery.in('id', filledIds)
  if (filled === 'empty' && filledIds.length > 0) {
    studentQuery = studentQuery.not('id', 'in', `(${filledIds.join(',')})`)
  }

  const from = (page - 1) * limit
  const {
    data: students,
    error: studentError,
    count,
  } = await studentQuery.range(from, from + limit - 1)
  if (studentError) {
    logger.error({ error: studentError.message }, 'Failed to fetch students for daily reports')
    return c.json({ error: 'Failed to fetch daily reports' }, 500)
  }

  if (!students || students.length === 0) return c.json(emptyPage(page, limit))

  const studentIds = students.map((s) => s.id)

  // Existing reports for these children on this date
  const { data: reports, error: reportError } = await supabase
    .from('daily_reports')
    .select('*')
    .is('deleted_at', null)
    .eq('report_date', date)
    .in('student_id', studentIds)

  if (reportError) {
    logger.error({ error: reportError.message }, 'Failed to fetch daily reports')
    return c.json({ error: 'Failed to fetch daily reports' }, 500)
  }

  const reportMap = new Map((reports ?? []).map((r) => [r.student_id, r]))

  const data = students.map((s) => {
    const { classrooms, ...rest } = s as Record<string, unknown>
    const cls = classrooms as { name: string } | null
    return {
      student: { ...rest, class_name: cls?.name ?? null },
      report: reportMap.get(s.id) ?? null,
    }
  })

  const total = count ?? 0
  return c.json({
    data,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  })
})

type ReportChanges = z.infer<typeof reportSchema> & { student_id: string }

/**
 * Upserts one day's reports for several children. Each row is completed from the live report
 * first (see mergeReport), and a report cleared earlier comes back to life.
 */
async function saveReports(c: Context, date: string, rows: ReportChanges[]) {
  const ids = rows.map((r) => r.student_id)
  const { data: live, error: liveError } = await supabase
    .from('daily_reports')
    .select(['student_id', ...REPORT_FIELDS].join(', '))
    .eq('report_date', date)
    .in('student_id', ids)
    .is('deleted_at', null)
  if (liveError) return { data: null, error: liveError }

  const liveMap = new Map(
    ((live ?? []) as unknown as Record<string, unknown>[]).map((r) => [r.student_id, r])
  )
  const user = c.get('user' as never) as { email?: string } | undefined
  const payload = rows.map(({ student_id, ...changes }) => ({
    student_id,
    report_date: date,
    ...mergeReport(liveMap.get(student_id), changes),
    recorded_by: user?.email ?? null,
    deleted_at: null,
    deleted_by: null,
    ...auditUpsert(c),
  }))

  const { data, error } = await supabase
    .from('daily_reports')
    .upsert(payload, { onConflict: 'student_id,report_date' })
    .select()
  return { data, error }
}

const bulkUpsertSchema = z.object({
  date: dateSchema,
  reports: z
    .array(z.object({ student_id: z.string().uuid(), ...reportFields }))
    .min(1)
    .max(100)
    .refine((rows) => new Set(rows.map((r) => r.student_id)).size === rows.length, {
      message: 'Each child once per save',
    }),
})

// POST /api/daily-reports/bulk-upsert — save the day sheet's pending rows in one call
dailyReports.post('/bulk-upsert', zValidator('json', bulkUpsertSchema), async (c) => {
  const { date, reports } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await saveReports(c, date, reports)
  if (error) {
    logger.error({ error: error.message }, 'Failed to save daily reports')
    return c.json({ error: 'Failed to save daily reports' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

const bulkDeleteSchema = z.object({
  date: dateSchema,
  student_ids: z.array(z.string().uuid()).min(1).max(100),
})

// POST /api/daily-reports/bulk-delete — clear the reports of several children for one day
dailyReports.post('/bulk-delete', zValidator('json', bulkDeleteSchema), async (c) => {
  const { date, student_ids } = c.req.valid('json')
  const { data, error } = await supabase
    .from('daily_reports')
    .update(auditDelete(c))
    .eq('report_date', date)
    .in('student_id', student_ids)
    .is('deleted_at', null)
    .select('id')
  if (error) {
    logger.error({ error: error.message }, 'Failed to clear daily reports')
    return c.json({ error: 'Failed to clear daily reports' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// PUT /api/daily-reports/:studentId/:date — upsert one report
dailyReports.put('/:studentId/:date', zValidator('json', reportSchema), async (c) => {
  const { studentId, date } = c.req.param()
  if (!isValidUUID(studentId)) return c.json({ error: 'Invalid ID' }, 400)
  if (!DATE.test(date)) return c.json({ error: 'Invalid date' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await saveReports(c, date, [{ student_id: studentId, ...body }])
  if (error || !data?.[0]) {
    logger.error({ error: error?.message }, 'Failed to save daily report')
    return c.json({ error: 'Failed to save daily report' }, 500)
  }
  return c.json(data[0])
})

// DELETE /api/daily-reports/:id
dailyReports.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('daily_reports')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)
  if (error) {
    logger.error({ error: error.message }, 'Failed to delete daily report')
    return c.json({ error: 'Failed to delete daily report' }, 500)
  }
  return c.json({ message: 'Report deleted' })
})

export default dailyReports
