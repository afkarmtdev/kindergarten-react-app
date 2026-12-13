import { Hono, type Context } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { auditUpsert } from '../lib/audit'
import { logger } from '../lib/logger'
import { sanitiseStrings } from '../lib/sanitise'
import { isValidUUID } from '../lib/validation'
import { sortFields, listOrderings, type Ordering } from '../lib/listQuery'
import { ATTENDANCE_STATUSES, markKey, withNotes, type MarkInput } from '../lib/attendance'

const attendance = new Hono()

const DATE = /^\d{4}-\d{2}-\d{2}$/
const dateSchema = z.string().regex(DATE)
const statusSchema = z.enum(ATTENDANCE_STATUSES)

const markSchema = z.object({
  student_id: z.string().uuid(),
  date: dateSchema,
  status: statusSchema,
  notes: z.string().max(500).nullable().optional(),
})

const datePageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(1000).default(20),
  status: z.enum([...ATTENDANCE_STATUSES, '']).optional(),
})

const emptyPage = (page: number, limit: number) => ({
  data: [],
  meta: { total: 0, page, limit, totalPages: 0 },
})

const sheetSchema = z.object({
  date: dateSchema,
  class_id: z.string().uuid().optional().or(z.literal('')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().optional(),
  /** A saved status that day, or unmarked: no mark yet */
  status: z.enum([...ATTENDANCE_STATUSES, 'unmarked', '']).optional(),
  ...sortFields(['full_name']),
})

const STUDENTS_ORDER: Ordering[] = [['full_name', { ascending: true }]]

// GET /api/attendance/sheet?date&class_id&search&status&sort&order
// The register: every active child (one page of them) with their mark for the day, or null
attendance.get('/sheet', zValidator('query', sheetSchema), async (c) => {
  const { date, class_id, page, limit, search, status, sort, order } = c.req.valid('query')

  // Which children have a mark that day (or this mark), for the status tabs
  let markedIds: string[] = []
  if (status) {
    let marks = supabase
      .from('attendance')
      .select('student_id')
      .eq('date', date)
      .is('deleted_at', null)
    if (status !== 'unmarked') marks = marks.eq('status', status)
    const { data: dayMarks, error } = await marks
    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch attendance ids')
      return c.json({ error: 'Failed to fetch attendance' }, 500)
    }
    markedIds = (dayMarks ?? []).map((r) => r.student_id as string)
    if (status !== 'unmarked' && markedIds.length === 0) return c.json(emptyPage(page, limit))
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
  if (status && status !== 'unmarked') studentQuery = studentQuery.in('id', markedIds)
  if (status === 'unmarked' && markedIds.length > 0) {
    studentQuery = studentQuery.not('id', 'in', `(${markedIds.join(',')})`)
  }

  const from = (page - 1) * limit
  const {
    data: students,
    error: studentError,
    count,
  } = await studentQuery.range(from, from + limit - 1)
  if (studentError) {
    logger.error({ error: studentError.message }, 'Failed to fetch students for attendance')
    return c.json({ error: 'Failed to fetch attendance' }, 500)
  }

  if (!students || students.length === 0) return c.json(emptyPage(page, limit))

  const { data: records, error: recordError } = await supabase
    .from('attendance')
    .select('*')
    .is('deleted_at', null)
    .eq('date', date)
    .in(
      'student_id',
      students.map((s) => s.id)
    )
  if (recordError) {
    logger.error({ error: recordError.message }, 'Failed to fetch attendance')
    return c.json({ error: 'Failed to fetch attendance' }, 500)
  }

  const recordMap = new Map((records ?? []).map((r) => [r.student_id, r]))
  const data = students.map((s) => {
    const { classrooms, ...rest } = s as Record<string, unknown>
    const cls = classrooms as { name: string } | null
    return {
      student: { ...rest, class_name: cls?.name ?? null },
      record: recordMap.get(s.id) ?? null,
    }
  })

  const total = count ?? 0
  return c.json({ data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } })
})

// GET attendance by date (paginated)
attendance.get('/date/:date', zValidator('query', datePageSchema), async (c) => {
  const { date } = c.req.param()
  if (!DATE.test(date)) return c.json({ error: 'Invalid date' }, 400)
  const { page, limit, status } = c.req.valid('query')
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('attendance')
    .select('*, students(full_name, classrooms(name), photo_url)', { count: 'exact' })
    .is('deleted_at', null)
    .eq('date', date)
    .order('created_at')
    .range(from, to)

  if (status) query = query.eq('status', status)

  const { data, error, count } = await query

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch attendance')
    return c.json({ error: 'Failed to fetch attendance' }, 500)
  }

  // Flatten classrooms join on nested students object
  const mapped = (data ?? []).map((rec) => {
    if (!rec.students) return rec
    const { classrooms, ...studentRest } = rec.students as {
      classrooms?: { name?: string } | null
    } & Record<string, unknown>
    return { ...rec, students: { ...studentRest, class_name: classrooms?.name ?? null } }
  })

  return c.json({
    data: mapped,
    meta: {
      total: count ?? 0,
      page,
      limit,
      totalPages: Math.ceil((count ?? 0) / limit),
    },
  })
})

const studentPageSchema = z.object({
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// GET attendance by student
attendance.get('/student/:studentId', zValidator('query', studentPageSchema), async (c) => {
  const { studentId } = c.req.param()
  if (!isValidUUID(studentId)) return c.json({ error: 'Invalid ID' }, 400)
  const { from: fromDate, to: toDate, page, limit } = c.req.valid('query')
  const rangeFrom = (page - 1) * limit

  let query = supabase
    .from('attendance')
    .select('*', { count: 'exact' })
    .is('deleted_at', null)
    .eq('student_id', studentId)
    .order('date', { ascending: false })
    .range(rangeFrom, rangeFrom + limit - 1)

  if (fromDate) query = query.gte('date', fromDate)
  if (toDate) query = query.lte('date', toDate)

  const { data, error, count } = await query
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch student attendance')
    return c.json({ error: 'Failed to fetch attendance' }, 500)
  }

  return c.json({
    data: data ?? [],
    meta: {
      total: count ?? 0,
      page,
      limit,
      totalPages: Math.ceil((count ?? 0) / limit),
    },
  })
})

/**
 * Upserts marks for one or more children. A note left out keeps the live note (see withNotes),
 * recorded_by is the signed-in staff member, and a mark soft-deleted by hand comes back.
 */
async function saveMarks(c: Context, marks: MarkInput[]) {
  const liveNotes = new Map<string, string | null>()
  const needNotes = marks.filter((m) => m.notes === undefined)
  if (needNotes.length > 0) {
    const { data: live, error } = await supabase
      .from('attendance')
      .select('student_id, date, notes')
      .in('student_id', [...new Set(needNotes.map((m) => m.student_id))])
      .in('date', [...new Set(needNotes.map((m) => m.date))])
      .is('deleted_at', null)
    if (error) return { data: null, error }
    for (const r of live ?? []) liveNotes.set(markKey(r.student_id, r.date), r.notes ?? null)
  }

  const user = c.get('user' as never) as { email?: string } | undefined
  const payload = withNotes(marks, liveNotes).map((row) => ({
    ...row,
    recorded_by: user?.email ?? 'staff',
    deleted_at: null,
    deleted_by: null,
    ...auditUpsert(c),
  }))

  const { data, error } = await supabase
    .from('attendance')
    .upsert(payload, { onConflict: 'student_id,date' })
    .select()
  return { data, error }
}

// POST mark one child
attendance.post('/', zValidator('json', markSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await saveMarks(c, [body])
  if (error || !data?.[0]) {
    logger.error({ error: error?.message }, 'Failed to save attendance')
    return c.json({ error: 'Failed to save attendance' }, 500)
  }
  return c.json(data[0], 201)
})

const bulkSchema = z
  .array(markSchema)
  .min(1)
  .max(100)
  .refine((rows) => new Set(rows.map((r) => markKey(r.student_id, r.date))).size === rows.length, {
    message: 'Each child once per day',
  })

// POST /api/attendance/bulk: save the register's pending marks in one call
attendance.post('/bulk', zValidator('json', bulkSchema), async (c) => {
  const { marks } = sanitiseStrings({ marks: c.req.valid('json') })
  const { data, error } = await saveMarks(c, marks)
  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk save attendance')
    return c.json({ error: 'Failed to save attendance' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})
// GET summary stats
attendance.get(
  '/stats/summary',
  zValidator(
    'query',
    z.object({
      month: z.coerce.number().int().min(1).max(12).optional(),
      year: z.coerce.number().int().min(2000).max(2100).optional(),
    })
  ),
  async (c) => {
    const { month, year } = c.req.valid('query')
    const targetMonth = month ?? new Date().getMonth() + 1
    const targetYear = year ?? new Date().getFullYear()

    const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`
    const endDate = new Date(Number(targetYear), Number(targetMonth), 0).toISOString().split('T')[0]

    const { data, error } = await supabase.rpc('dashboard_attendance_summary', {
      p_start_date: startDate,
      p_end_date: endDate,
    })

    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch attendance summary')
      return c.json({ error: 'Failed to fetch attendance summary' }, 500)
    }
    return c.json(data ?? {})
  }
)

// GET attendance trend for charts (non-paginated)
attendance.get(
  '/stats/trend',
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
    const endDate = now.toISOString().split('T')[0]

    const { data, error } = await supabase.rpc('dashboard_attendance_trend', {
      p_start_date: startDate,
      p_end_date: endDate,
    })

    if (error) {
      logger.error({ error: error.message }, 'Failed to fetch attendance trend')
      return c.json({ error: 'Failed to fetch attendance trend' }, 500)
    }
    return c.json(data ?? [])
  }
)

export default attendance
