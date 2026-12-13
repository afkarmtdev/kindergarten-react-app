import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditCreate, auditUpdate, auditDelete, getActor } from '../lib/audit'
import { logger } from '../lib/logger'
import { orIlike } from '../lib/search'
import { joinedOne } from '../lib/staffAccounts'
import { resolveYears, rolloverPlanError } from '../lib/classBatches'
import { sortFields, listOrderings, bulkIdsSchema } from '../lib/listQuery'

const classes = new Hono()

const yearSchema = z
  .string()
  .length(4)
  .regex(/^\d{4}$/)

// A batch's teacher is a staff login (teacher_id) or, for a teacher without one, a typed name.
const batchFields = {
  name: z.string().min(1).max(100),
  level: z
    .union([z.literal(4), z.literal(5), z.literal(6)])
    .nullable()
    .optional(),
  teacher_id: z.string().uuid().nullable().optional(),
  teacher_name: z.string().max(200).optional(),
  capacity: z.number().int().positive(),
}

const classSchema = z.object({ ...batchFields, academic_year: yearSchema })

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(9),
  search: z.string().optional(),
  status: z.enum(['active', 'graduated', '']).optional(),
  year: yearSchema.or(z.literal('')).optional(),
  ...sortFields([
    'name',
    'academic_year',
    'level',
    'teacher_name',
    'capacity',
    'status',
    'created_at',
  ]),
})

/** Display names of the given staff logins, by user id. */
async function staffNames(ids: string[]): Promise<Map<string, string | null> | null> {
  if (ids.length === 0) return new Map()
  const { data, error } = await supabase
    .from('staff_accounts')
    .select('user_id, full_name')
    .in('user_id', ids)
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch class teachers')
    return null
  }
  return new Map(
    (data ?? []).map((row: { user_id: string; full_name: string | null }) => [
      row.user_id,
      row.full_name,
    ])
  )
}

type TeacherFields = { teacher_id?: string | null; teacher_name?: string }

/**
 * teacher_name is what every screen and document shows, so it is copied from the staff
 * login when one is picked. Returns the fields to write, or an error message.
 */
function withTeacherName<T extends TeacherFields>(
  body: T,
  names: Map<string, string | null>,
  required: boolean
): { body: T } | { error: string } {
  if (body.teacher_id) {
    if (!names.has(body.teacher_id)) return { error: 'Teacher not found' }
    const name = names.get(body.teacher_id) || body.teacher_name?.trim()
    if (!name) return { error: 'That staff login has no name yet' }
    return { body: { ...body, teacher_name: name } }
  }
  if (required && !body.teacher_name?.trim()) return { error: 'Teacher is required' }
  return { body }
}

// GET /count — lightweight active class count (no joins)
classes.get('/count', async (c) => {
  const { count, error } = await supabase
    .from('classrooms')
    .select('id', { count: 'exact', head: true })
    .is('deleted_at', null)
    .eq('status', 'active')

  if (error) {
    logger.error({ error: error.message }, 'Failed to count classes')
    return c.json({ error: 'Failed to count classes' }, 500)
  }
  return c.json({ count: count ?? 0 })
})

// GET /years — the school's current academic year and every year that has a batch
classes.get('/years', async (c) => {
  const [info, batches] = await Promise.all([
    supabase.from('school_info').select('current_academic_year').limit(1).maybeSingle(),
    supabase.from('classrooms').select('academic_year, status').is('deleted_at', null),
  ])

  if (batches.error) {
    logger.error({ error: batches.error.message }, 'Failed to fetch class years')
    return c.json({ error: 'Failed to fetch class years' }, 500)
  }
  // A missing column (migration not run yet) or row falls back to the batches themselves
  if (info.error) logger.error({ error: info.error.message }, 'Failed to read current year')

  return c.json(
    resolveYears(info.data?.current_academic_year, batches.data ?? [], new Date().getFullYear())
  )
})

// GET /teachers — staff logins that can be put in charge of a batch
classes.get('/teachers', async (c) => {
  const { data, error } = await supabase
    .from('staff_accounts')
    .select('user_id, full_name, roles(name, deleted_at)')
    .not('role_id', 'is', null)
    .order('full_name')

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch teachers')
    return c.json({ error: 'Failed to fetch teachers' }, 500)
  }

  type Row = {
    user_id: string
    full_name: string | null
    roles:
      | { name: string; deleted_at: string | null }
      | { name: string; deleted_at: string | null }[]
      | null
  }
  const teachers = ((data ?? []) as Row[]).flatMap((row) => {
    const role = joinedOne(row.roles)
    const name = row.full_name?.trim()
    // A login without a name cannot be shown on a class; it is named on the Permissions page
    if (!name || !role || role.deleted_at) return []
    return [{ id: row.user_id, full_name: name, role_name: role.name }]
  })
  return c.json({ data: teachers })
})

// GET all classes (paginated) with student count
classes.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, status, year, sort, order } = c.req.valid('query')
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('classrooms')
    .select('*', { count: 'exact' })
    .is('deleted_at', null)
    .range(from, to)

  for (const [column, options] of listOrderings(sort, order, [['name', { ascending: true }]])) {
    query = query.order(column, options)
  }

  if (search) {
    query = query.or(orIlike(['name', 'teacher_name'], search))
  }
  if (status) query = query.eq('status', status)
  if (year) query = query.eq('academic_year', year)

  const { data: classData, error, count } = await query

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch classes')
    return c.json({ error: 'Failed to fetch classes' }, 500)
  }

  // Count students per class using class_id FK
  const classIds = (classData ?? []).map((cls) => cls.id)
  const studentCounts: Record<string, number> = {}

  if (classIds.length > 0) {
    const { data: countData } = await supabase.rpc('dashboard_class_student_counts', {
      p_class_ids: classIds,
    })

    for (const row of countData ?? []) {
      studentCounts[row.class_id] = Number(row.student_count)
    }
  }

  const data = (classData ?? []).map((cls) => ({
    ...cls,
    student_count: studentCounts[cls.id] ?? 0,
  }))

  return c.json({
    data,
    meta: {
      total: count ?? 0,
      page,
      limit,
      totalPages: Math.ceil((count ?? 0) / limit),
    },
  })
})

// GET single class with students
classes.get('/:id', async (c) => {
  const { id } = c.req.param()
  const { data: cls, error } = await supabase
    .from('classrooms')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error) return c.json({ error: 'Class not found' }, 404)

  const { data: students } = await supabase
    .from('students')
    .select('*')
    .eq('class_id', id)
    .is('deleted_at', null)
    .eq('status', 'active')

  return c.json({ ...cls, students: students ?? [] })
})

// POST create class
classes.post('/', zValidator('json', classSchema), async (c) => {
  const input = sanitiseStrings(c.req.valid('json'))
  const names = await staffNames(input.teacher_id ? [input.teacher_id] : [])
  if (!names) return c.json({ error: 'Failed to create class' }, 500)
  const resolved = withTeacherName(input, names, true)
  if ('error' in resolved) return c.json({ error: resolved.error }, 400)
  const body = resolved.body

  const { data, error } = await supabase
    .from('classrooms')
    .insert({ ...body, ...auditCreate(c) })
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to create class')
    return c.json({ error: 'Failed to create class' }, 500)
  }
  return c.json(data, 201)
})

// PUT update class
classes.put('/:id', zValidator('json', classSchema.partial()), async (c) => {
  const { id } = c.req.param()
  const input = sanitiseStrings(c.req.valid('json'))
  const names = await staffNames(input.teacher_id ? [input.teacher_id] : [])
  if (!names) return c.json({ error: 'Failed to update class' }, 500)
  const resolved = withTeacherName(input, names, false)
  if ('error' in resolved) return c.json({ error: resolved.error }, 400)
  const body = resolved.body

  const { data, error } = await supabase
    .from('classrooms')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to update class')
    return c.json({ error: 'Failed to update class' }, 500)
  }
  return c.json(data)
})

// DELETE class
classes.delete('/:id', async (c) => {
  const { id } = c.req.param()
  const { error } = await supabase
    .from('classrooms')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to delete class')
    return c.json({ error: 'Failed to delete class' }, 500)
  }
  return c.json({ message: 'Class deleted' })
})

// POST /:id/graduate — graduate a class and its students
const graduateSchema = z.object({
  student_ids: z.array(z.string().uuid()).min(1),
  reassign_class_id: z.preprocess((v) => (!v ? undefined : v), z.string().uuid().optional()),
  reassign_student_ids: z.array(z.string().uuid()).optional(),
})

classes.post('/:id/graduate', zValidator('json', graduateSchema), async (c) => {
  const { id } = c.req.param()
  const { student_ids, reassign_class_id, reassign_student_ids } = c.req.valid('json')

  // Verify class exists and is active
  const { data: cls, error: clsError } = await supabase
    .from('classrooms')
    .select('id, status')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (clsError || !cls) return c.json({ error: 'Class not found' }, 404)
  if (cls.status === 'graduated') return c.json({ error: 'Class is already graduated' }, 400)

  // Graduate selected students
  const { error: gradError } = await supabase
    .from('students')
    .update({ status: 'graduated', ...auditUpdate(c) })
    .in('id', student_ids)
    .is('deleted_at', null)

  if (gradError) {
    logger.error({ error: gradError.message }, 'Failed to graduate students')
    return c.json({ error: 'Failed to graduate class' }, 500)
  }

  // Reassign remaining students if destination provided
  let reassigned_count = 0
  if (reassign_class_id && reassign_student_ids && reassign_student_ids.length > 0) {
    // Verify destination class exists and is active
    const { data: dest } = await supabase
      .from('classrooms')
      .select('id')
      .eq('id', reassign_class_id)
      .eq('status', 'active')
      .is('deleted_at', null)
      .single()

    if (!dest) return c.json({ error: 'Destination class not found or not active' }, 400)

    const { error: reassignError } = await supabase
      .from('students')
      .update({ class_id: reassign_class_id, ...auditUpdate(c) })
      .in('id', reassign_student_ids)
      .is('deleted_at', null)

    if (reassignError) {
      logger.error({ error: reassignError.message }, 'Failed to reassign students')
      return c.json({ error: 'Failed to graduate class' }, 500)
    }
    reassigned_count = reassign_student_ids.length
  }

  // Graduate the class itself
  const { error: classGradError } = await supabase
    .from('classrooms')
    .update({ status: 'graduated', ...auditUpdate(c) })
    .eq('id', id)

  if (classGradError) {
    logger.error({ error: classGradError.message }, 'Failed to mark class graduated')
    return c.json({ error: 'Failed to graduate class' }, 500)
  }

  return c.json({
    message: 'Class graduated',
    graduated_count: student_ids.length,
    reassigned_count,
  })
})

// POST /bulk-delete — soft delete up to 100 classes
classes.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('classrooms')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete classes')
    return c.json({ error: 'Failed to delete classes' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /copy-year — create next year's batches in one go (the first half of "Start new year")
const copyYearSchema = z.object({
  to_year: yearSchema,
  classes: z.array(z.object(batchFields)).min(1).max(50),
})

classes.post('/copy-year', zValidator('json', copyYearSchema), async (c) => {
  const { to_year, classes: input } = sanitiseStrings(c.req.valid('json'))

  const lower = (name: string) => name.trim().toLowerCase()
  const wanted = input.map((cls) => lower(cls.name))
  if (new Set(wanted).size !== wanted.length) {
    return c.json({ error: 'Two classes have the same name' }, 400)
  }

  const { data: existing, error: existingError } = await supabase
    .from('classrooms')
    .select('name')
    .eq('academic_year', to_year)
    .is('deleted_at', null)

  if (existingError) {
    logger.error({ error: existingError.message }, 'Failed to check existing classes')
    return c.json({ error: 'Failed to create classes' }, 500)
  }
  const taken = new Set((existing ?? []).map((row: { name: string }) => lower(row.name)))
  const clashes = input.filter((cls) => taken.has(lower(cls.name))).map((cls) => cls.name)
  if (clashes.length > 0) {
    return c.json({ error: 'Some classes already exist in that year', names: clashes }, 409)
  }

  const teacherIds = [...new Set(input.flatMap((cls) => (cls.teacher_id ? [cls.teacher_id] : [])))]
  const names = await staffNames(teacherIds)
  if (!names) return c.json({ error: 'Failed to create classes' }, 500)

  const rows = []
  for (const cls of input) {
    const resolved = withTeacherName(cls, names, true)
    if ('error' in resolved) return c.json({ error: `${cls.name}: ${resolved.error}` }, 400)
    rows.push({
      ...resolved.body,
      name: cls.name.trim(),
      academic_year: to_year,
      ...auditCreate(c),
    })
  }

  const { data, error } = await supabase.from('classrooms').insert(rows).select()
  if (error) {
    logger.error({ error: error.message }, 'Failed to copy classes to the new year')
    return c.json({ error: 'Failed to create classes' }, 500)
  }
  return c.json({ data: data ?? [] }, 201)
})

// POST /rollover — move or graduate every student of the closing batches, close those
// batches and make to_year the current year. One database transaction (rollover_academic_year).
const destination = z.union([z.literal('graduate'), z.string().uuid()])
const rolloverSchema = z.object({
  to_year: yearSchema,
  plans: z
    .array(
      z.object({
        class_id: z.string().uuid(),
        to: destination,
        exceptions: z
          .array(
            z.object({
              student_id: z.string().uuid(),
              to: z.union([z.literal('leave'), destination]),
            })
          )
          .max(200)
          .optional(),
      })
    )
    .min(1)
    .max(100),
})

classes.post('/rollover', zValidator('json', rolloverSchema), async (c) => {
  const { to_year, plans } = c.req.valid('json')

  const planError = rolloverPlanError(plans)
  if (planError) return c.json({ error: planError }, 400)

  const { data, error } = await supabase.rpc('rollover_academic_year', {
    p_to_year: to_year,
    p_plans: plans,
    p_actor: getActor(c),
  })

  if (error) {
    logger.error({ error: error.message }, 'Failed to roll over the academic year')
    // The function raises "rollover: ..." when a class was closed, removed or moved to
    // another year after the page loaded; nothing was changed
    if (error.message.startsWith('rollover:')) {
      return c.json(
        { error: 'The classes changed since this page loaded. Reload and try again.' },
        409
      )
    }
    return c.json({ error: 'Failed to start the new year' }, 500)
  }

  const result = (data ?? {}) as Partial<Record<'moved' | 'graduated' | 'left' | 'closed', number>>
  return c.json({
    message: 'New year started',
    moved: result.moved ?? 0,
    graduated: result.graduated ?? 0,
    left: result.left ?? 0,
    closed: result.closed ?? 0,
  })
})

export default classes
