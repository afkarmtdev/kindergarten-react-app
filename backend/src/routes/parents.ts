import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditCreate, auditUpdate, auditDelete } from '../lib/audit'
import { logger } from '../lib/logger'
import { activeParent, hasLiveStudent, type ParentLink } from '../lib/parentLinks'
import { orIlike } from '../lib/search'
import { isValidUUID } from '../lib/validation'
import { sortFields, listOrderings, bulkIdsSchema } from '../lib/listQuery'

const parents = new Hono()

const parentSchema = z.object({
  full_name: z.string().min(1),
  // Stored lower-cased: the student form finds parents by lower-cased email (upsertParentLink)
  email: z.string().trim().toLowerCase().email().optional().nullable(),
  phone: z.string().min(1),
})

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().optional(),
  // Portal access issued (an access code exists) or not
  portal: z.enum(['yes', 'no', '']).optional(),
  ...sortFields(['full_name', 'email', 'phone', 'created_at']),
})

const PARENT_COLUMNS = 'id, full_name, email, phone, access_code, created_at, modified_at'
// Postgres unique violation: parents.email is unique, deleted parents included
const UNIQUE_VIOLATION = '23505'
const EMAIL_TAKEN = { error: 'A parent with this email already exists', field: 'email' }

// GET all parents (paginated + filtered)
parents.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, portal, sort, order } = c.req.valid('query')
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('parents')
    .select(`${PARENT_COLUMNS}, parent_students(id, deleted_at, students(full_name, deleted_at))`, {
      count: 'exact',
    })
    .is('deleted_at', null)
    .range(from, to)

  for (const [column, options] of listOrderings(sort, order, [
    ['full_name', { ascending: true }],
  ])) {
    query = query.order(column, options)
  }
  if (portal === 'yes') query = query.not('access_code', 'is', null)
  if (portal === 'no') query = query.is('access_code', null)

  if (search) {
    query = query.or(orIlike(['full_name', 'email', 'phone'], search))
  }

  const { data, error, count } = await query

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch parents')
    return c.json({ error: 'Failed to fetch parents' }, 500)
  }

  const mapped = (data ?? []).map((row: Record<string, unknown>) => {
    const { parent_students, ...rest } = row as {
      parent_students?: {
        id: string
        deleted_at: string | null
        students: { full_name?: string; deleted_at: string | null } | null
      }[]
    } & Record<string, unknown>
    // Unlinked links and deleted students both keep their rows; list neither
    const children_names = (parent_students ?? [])
      .filter(hasLiveStudent)
      .map((link) => link.students?.full_name ?? '')
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
    const children_count = (parent_students ?? []).filter(hasLiveStudent).length
    return { ...rest, children_count, children_names }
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

type ParentRow = ParentLink<Record<string, unknown>>

// GET parent by student ID (for student profile portal access card)
parents.get('/by-student/:studentId', async (c) => {
  const { studentId } = c.req.param()
  if (!isValidUUID(studentId)) return c.json({ error: 'Invalid ID' }, 400)

  // All live links, so a deleted parent on one link cannot hide a live parent on another
  const { data: links, error } = await supabase
    .from('parent_students')
    .select(
      'created_at, deleted_at, parents(id, full_name, email, phone, access_code, portal_pin_hash, created_at, deleted_at)'
    )
    .eq('student_id', studentId)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch parent for student')
    return c.json({ data: null })
  }

  // parents is many-to-one (an object), but untyped supabase-js infers nested selects as arrays
  const parentLinks = (links ?? []).map((link: Record<string, unknown>) => link as ParentRow)
  const parent = activeParent(parentLinks)
  if (!parent) return c.json({ data: null })

  // Only whether a PIN is set leaves the server, never the hash
  const { portal_pin_hash, ...rest } = parent
  return c.json({ data: { ...rest, has_pin: !!portal_pin_hash } })
})

// GET single parent with linked children
parents.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  const { data: parent, error } = await supabase
    .from('parents')
    .select(PARENT_COLUMNS)
    .is('deleted_at', null)
    .eq('id', id)
    .single()

  if (error || !parent) return c.json({ error: 'Parent not found' }, 404)

  // Fetch linked children via parent_students join
  const { data: links } = await supabase
    .from('parent_students')
    .select(
      'relationship, students(id, full_name, photo_url, status, deleted_at, classrooms(name, academic_year))'
    )
    .eq('parent_id', id)
    .is('deleted_at', null)

  // A soft-deleted student keeps its link row; leave it out of the children list
  const children = (links ?? []).filter(hasLiveStudent).map((link: Record<string, unknown>) => {
    const student = link.students as {
      id: string
      full_name: string
      photo_url: string | null
      status?: string
      classrooms: { name: string; academic_year?: string } | null
    } | null
    return {
      id: student?.id ?? '',
      full_name: student?.full_name ?? '',
      class_name: student?.classrooms?.name ?? null,
      class_year: student?.classrooms?.academic_year ?? null,
      status: student?.status ?? 'active',
      photo_url: student?.photo_url ?? null,
      relationship: link.relationship as string,
    }
  })

  return c.json({ ...parent, children })
})

// POST create parent
parents.post('/', zValidator('json', parentSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('parents')
    .insert({ ...body, ...auditCreate(c) })
    .select(PARENT_COLUMNS)
    .single()

  if (error?.code === UNIQUE_VIOLATION && body.email) {
    // The email belongs to a parent already. A deleted one is restored with the new details
    // and no portal access (as the student form does); a live one is a clash.
    const { data: restored } = await supabase
      .from('parents')
      .update({
        ...body,
        deleted_at: null,
        deleted_by: null,
        access_code: null,
        portal_pin_hash: null,
        ...auditUpdate(c),
      })
      .eq('email', body.email)
      .not('deleted_at', 'is', null)
      .select(PARENT_COLUMNS)
      .maybeSingle()
    if (restored) return c.json(restored, 201)
    return c.json(EMAIL_TAKEN, 409)
  }
  if (error) {
    logger.error({ error: error.message }, 'Failed to create parent')
    return c.json({ error: 'Failed to create parent' }, 500)
  }
  return c.json(data, 201)
})

// PUT update parent
parents.put('/:id', zValidator('json', parentSchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await supabase
    .from('parents')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select(PARENT_COLUMNS)
    .single()

  if (error?.code === UNIQUE_VIOLATION) return c.json(EMAIL_TAKEN, 409)
  if (error) {
    logger.error({ error: error.message }, 'Failed to update parent')
    return c.json({ error: 'Failed to update parent' }, 500)
  }
  return c.json(data)
})

// DELETE parent
parents.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  // Also log the parent out: the portal middleware trusts any live session, and login
  // already refuses deleted parents, so removing the sessions ends their portal access
  const [{ error }, { error: sessionError }] = await Promise.all([
    supabase.from('parents').update(auditDelete(c)).eq('id', id).is('deleted_at', null),
    supabase.from('parent_sessions').delete().eq('parent_id', id),
  ])

  if (error || sessionError) {
    logger.error({ error: (error ?? sessionError)?.message }, 'Failed to delete parent')
    return c.json({ error: 'Failed to delete parent' }, 500)
  }
  return c.json({ message: 'Parent deleted' })
})

// POST /bulk-delete — soft delete up to 100 parents and log them out of the portal
parents.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const [{ data, error }, { error: sessionError }] = await Promise.all([
    supabase
      .from('parents')
      .update(auditDelete(c))
      .in('id', ids)
      .is('deleted_at', null)
      .select('id'),
    supabase.from('parent_sessions').delete().in('parent_id', ids),
  ])

  if (error || sessionError) {
    logger.error({ error: (error ?? sessionError)?.message }, 'Failed to bulk delete parents')
    return c.json({ error: 'Failed to delete parents' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /:id/access-code — generate a unique access code for a parent
parents.post('/:id/access-code', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  // Generate KC-YYYY-NNNN format; retry up to 5 times on collision
  for (let attempt = 0; attempt < 5; attempt++) {
    const year = new Date().getFullYear()
    const suffix = String(Math.floor(Math.random() * 9000) + 1000)
    const accessCode = `KC-${year}-${suffix}`

    const { data, error } = await supabase
      .from('parents')
      .update({ access_code: accessCode })
      .eq('id', id)
      .select('id, access_code')
      .single()

    if (!error && data) return c.json({ access_code: data.access_code })
    // If unique constraint violation, retry; otherwise bail
    if (error && !error.message.includes('unique')) {
      logger.error({ error: error.message }, 'Failed to generate access code')
      return c.json({ error: 'Failed to generate access code' }, 500)
    }
  }

  return c.json({ error: 'Failed to generate unique access code' }, 500)
})

// PUT /:id/portal-pin — set or reset the parent portal PIN
parents.put(
  '/:id/portal-pin',
  zValidator(
    'json',
    z.object({
      pin: z
        .string()
        .length(6)
        .regex(/^\d{6}$/, 'PIN must be 6 digits'),
    })
  ),
  async (c) => {
    const { id } = c.req.param()
    if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
    const { pin } = c.req.valid('json')

    const hash = await Bun.password.hash(pin)

    const { error } = await supabase.from('parents').update({ portal_pin_hash: hash }).eq('id', id)

    if (error) {
      logger.error({ error: error.message }, 'Failed to set PIN')
      return c.json({ error: 'Failed to set PIN' }, 500)
    }
    return c.json({ ok: true })
  }
)

// DELETE /:id/portal-access — revoke all parent portal access
parents.delete('/:id/portal-access', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  const [{ error: parentError }, { error: sessionError }] = await Promise.all([
    supabase.from('parents').update({ access_code: null, portal_pin_hash: null }).eq('id', id),
    supabase.from('parent_sessions').delete().eq('parent_id', id),
  ])

  if (parentError) {
    logger.error({ error: parentError.message }, 'Failed to revoke portal access')
    return c.json({ error: 'Failed to revoke portal access' }, 500)
  }
  if (sessionError) {
    logger.error({ error: sessionError.message }, 'Failed to delete parent sessions')
    return c.json({ error: 'Failed to revoke portal access' }, 500)
  }

  return c.json({ ok: true })
})

// POST /:id/link-student — link a student to this parent
parents.post(
  '/:id/link-student',
  zValidator(
    'json',
    z.object({
      student_id: z.string().uuid(),
      relationship: z
        .enum(['parent', 'guardian', 'step_parent', 'other'])
        .optional()
        .default('parent'),
    })
  ),
  async (c) => {
    const { id } = c.req.param()
    if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
    const { student_id, relationship } = c.req.valid('json')

    // Validate student exists
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id')
      .eq('id', student_id)
      .is('deleted_at', null)
      .single()

    if (studentError || !student) {
      return c.json({ error: 'Student not found' }, 404)
    }

    // Upsert so a pair that was unlinked before (soft-deleted row) is re-activated
    // instead of hitting unique(parent_id, student_id)
    const { data, error } = await supabase
      .from('parent_students')
      .upsert(
        { parent_id: id, student_id, relationship, deleted_at: null, deleted_by: null },
        { onConflict: 'parent_id,student_id' }
      )
      .select()
      .single()

    if (error) {
      logger.error({ error: error.message }, 'Failed to link student')
      return c.json({ error: 'Failed to link student' }, 500)
    }
    return c.json(data, 201)
  }
)

// DELETE /:parentId/unlink-student/:studentId — remove link between parent and student
parents.delete('/:parentId/unlink-student/:studentId', async (c) => {
  const { parentId, studentId } = c.req.param()
  if (!isValidUUID(parentId) || !isValidUUID(studentId)) return c.json({ error: 'Invalid ID' }, 400)

  const { error } = await supabase
    .from('parent_students')
    .update(auditDelete(c))
    .eq('parent_id', parentId)
    .eq('student_id', studentId)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to unlink student')
    return c.json({ error: 'Failed to unlink student' }, 500)
  }
  return c.json({ message: 'Student unlinked' })
})

// GET /:id/sessions — list active portal sessions for a parent (admin)
parents.get('/:id/sessions', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const now = new Date().toISOString()

  const { data, error } = await supabase
    .from('parent_sessions')
    .select('id, device_label, created_at, expires_at')
    .eq('parent_id', id)
    .gt('expires_at', now)
    .order('created_at', { ascending: false })

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch sessions')
    return c.json({ error: 'Failed to fetch sessions' }, 500)
  }
  return c.json({ data: data ?? [] })
})

// DELETE /:id/sessions/:sessionId — revoke a specific session (admin)
parents.delete('/:id/sessions/:sessionId', async (c) => {
  const { id, sessionId } = c.req.param()
  if (!isValidUUID(id) || !isValidUUID(sessionId)) return c.json({ error: 'Invalid ID' }, 400)

  // Verify session belongs to this parent
  const { data: session } = await supabase
    .from('parent_sessions')
    .select('id')
    .eq('id', sessionId)
    .eq('parent_id', id)
    .single()

  if (!session) return c.json({ error: 'Session not found' }, 404)

  const { error } = await supabase.from('parent_sessions').delete().eq('id', sessionId)

  if (error) {
    logger.error({ error: error.message }, 'Failed to revoke session')
    return c.json({ error: 'Failed to revoke session' }, 500)
  }
  return c.json({ ok: true })
})

export default parents
