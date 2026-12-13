// ─── Art wall (admin) ─────────────────────────────────────────────────────────
// Photos of children's artwork, pinned on the website's cork board. The website shows
// the visible ones (index.ts /api/public/art-wall) in display order, newest first within
// an order. The artist's name is copied onto the row (student_name) so the artwork keeps
// its name if the student record goes.

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditCreate, auditUpdate, auditDelete } from '../lib/audit'
import { logger } from '../lib/logger'
import { orIlike } from '../lib/search'
import { isValidUUID } from '../lib/validation'
import { sortFields, listOrderings, bulkIdsSchema, type Ordering } from '../lib/listQuery'

const artWall = new Hono()

// student_name is never taken from the client: it is copied from the student picked
const artWallSchema = z.object({
  photo_url: z.string().url().max(1000),
  // null clears the caption, the artist or the date on an edit
  caption: z.string().max(500).nullable().optional(),
  student_id: z.string().uuid().nullable().optional(),
  artwork_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  display_order: z.number().int().min(0).max(9999).default(0),
  is_visible: z.boolean().default(true),
  /** null: the card takes a small tilt worked out from its id */
  tilt_angle: z.number().int().min(-15).max(15).nullable().optional(),
})

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  /** shown: on the website. hidden: kept but not shown */
  visibility: z.enum(['shown', 'hidden', '']).optional(),
  ...sortFields([
    'caption',
    'student_name',
    'artwork_date',
    'display_order',
    'is_visible',
    'created_at',
  ]),
})

const byStudentSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
})

// The order the website shows them in
const DEFAULT_ORDER: Ordering[] = [
  ['display_order', { ascending: true }],
  ['created_at', { ascending: false }],
]

type Artist = { student_id?: string | null; student_name?: string | null }

/**
 * The artist columns for a write: nothing when the body leaves the artist alone, both
 * null to clear it, or the picked student's id and current name. null when the student
 * cannot be found.
 */
async function resolveArtist(studentId: string | null | undefined): Promise<Artist | null> {
  if (studentId === undefined) return {}
  if (studentId === null) return { student_id: null, student_name: null }
  const { data } = await supabase
    .from('students')
    .select('full_name')
    .eq('id', studentId)
    .is('deleted_at', null)
    .single()
  return data ? { student_id: studentId, student_name: data.full_name } : null
}

function pageMeta(count: number | null, page: number, limit: number) {
  return { total: count ?? 0, page, limit, totalPages: Math.ceil((count ?? 0) / limit) }
}

// GET /api/art-wall — paginated, filtered by visibility and search
artWall.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, visibility, sort, order } = c.req.valid('query')

  let query = supabase.from('art_wall').select('*', { count: 'exact' }).is('deleted_at', null)

  const orderings = listOrderings(sort, order, DEFAULT_ORDER)
  // Ties in display order (often all 0) read newest first, as on the website
  if (sort === 'display_order' || sort === 'is_visible') {
    orderings.splice(1, 0, ['created_at', { ascending: false }])
  }
  for (const [column, options] of orderings) query = query.order(column, options)

  if (search) query = query.or(orIlike(['caption', 'student_name'], search))
  if (visibility === 'shown') query = query.eq('is_visible', true)
  if (visibility === 'hidden') query = query.eq('is_visible', false)

  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1)

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch artwork')
    return c.json({ error: 'Failed to fetch artwork' }, 500)
  }
  return c.json({ data: data ?? [], meta: pageMeta(count, page, limit) })
})

// GET /api/art-wall/by-student/:studentId — one child's artwork, for the student profile
artWall.get('/by-student/:studentId', zValidator('query', byStudentSchema), async (c) => {
  const { studentId } = c.req.param()
  if (!isValidUUID(studentId)) return c.json({ error: 'Invalid ID' }, 400)
  const { page, limit } = c.req.valid('query')

  const { data, error, count } = await supabase
    .from('art_wall')
    .select('*', { count: 'exact' })
    .is('deleted_at', null)
    .eq('student_id', studentId)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })
    .range((page - 1) * limit, page * limit - 1)

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch student artwork')
    return c.json({ error: 'Failed to fetch artwork' }, 500)
  }
  return c.json({ data: data ?? [], meta: pageMeta(count, page, limit) })
})

// POST /api/art-wall/bulk-delete — soft delete up to 100 artworks
artWall.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('art_wall')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete artwork')
    return c.json({ error: 'Failed to delete artwork' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /api/art-wall/bulk-visibility — show or hide up to 100 artworks
artWall.post(
  '/bulk-visibility',
  zValidator('json', bulkIdsSchema.extend({ is_visible: z.boolean() })),
  async (c) => {
    const { ids, is_visible } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('art_wall')
      .update({ is_visible, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk update artwork visibility')
      return c.json({ error: 'Failed to update artwork' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// GET /api/art-wall/:id — one artwork, for the entry page
artWall.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('art_wall')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) return c.json({ error: 'Artwork not found' }, 404)
  return c.json(data)
})

/** The write body with the artist resolved; null when the student picked cannot be found */
async function withArtist<T extends { student_id?: string | null }>(body: T) {
  const { student_id, ...rest } = body
  const artist = await resolveArtist(student_id)
  return artist ? { ...rest, ...artist } : null
}

// POST /api/art-wall
artWall.post('/', zValidator('json', artWallSchema), async (c) => {
  const row = await withArtist(sanitiseStrings(c.req.valid('json')))
  if (!row) return c.json({ error: 'Student not found' }, 400)

  const { data, error } = await supabase
    .from('art_wall')
    .insert({ ...row, ...auditCreate(c) })
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to create artwork')
    return c.json({ error: 'Failed to create artwork' }, 500)
  }
  return c.json(data, 201)
})

// PUT /api/art-wall/:id — also the show/hide toggle in the list
artWall.put('/:id', zValidator('json', artWallSchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const row = await withArtist(sanitiseStrings(c.req.valid('json')))
  if (!row) return c.json({ error: 'Student not found' }, 400)

  const { data, error } = await supabase
    .from('art_wall')
    .update({ ...row, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to update artwork')
    return c.json({ error: 'Failed to update artwork' }, 500)
  }
  return c.json(data)
})

// DELETE /api/art-wall/:id
artWall.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('art_wall')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to delete artwork')
    return c.json({ error: 'Failed to delete artwork' }, 500)
  }
  return c.json({ message: 'Art wall item deleted' })
})

export default artWall
