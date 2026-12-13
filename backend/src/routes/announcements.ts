// ─── Announcements (admin) ────────────────────────────────────────────────────
// News for families. The landing page and the parent portal show the ones that have not
// expired (index.ts /api/public/announcements and portal.ts), pinned first, newest next.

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

const announcements = new Hono()

const categoryEnum = z.enum(['general', 'holiday', 'event', 'reminder'])
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')

const announcementSchema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(5000),
  category: categoryEnum.default('general'),
  // null clears the banner or the end date on an edit
  image_url: z.string().url().max(1000).nullable().optional(),
  is_pinned: z.boolean().default(false),
  expires_at: dateString.nullable().optional(),
})

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  category: categoryEnum.or(z.literal('')).optional(),
  /** live: still shown to families. expired: past its end date */
  state: z.enum(['live', 'expired', '']).optional(),
  ...sortFields(['title', 'category', 'is_pinned', 'expires_at', 'created_at']),
})

// The order families see them in
const DEFAULT_ORDER: Ordering[] = [
  ['is_pinned', { ascending: false }],
  ['created_at', { ascending: false }],
]

/** Today as the public endpoints compute it, so "live" here matches what families see */
const today = () => new Date().toISOString().split('T')[0]

// GET /api/announcements — paginated, filtered by category, state and search
announcements.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, category, state, sort, order } = c.req.valid('query')

  let query = supabase.from('announcements').select('*', { count: 'exact' }).is('deleted_at', null)

  const orderings = listOrderings(sort, order, DEFAULT_ORDER)
  // Pinned on its own leaves ties in id order; newest first reads like the website
  if (sort === 'is_pinned') orderings.splice(1, 0, ['created_at', { ascending: false }])
  for (const [column, options] of orderings) query = query.order(column, options)

  if (search) query = query.or(orIlike(['title', 'body'], search))
  if (category) query = query.eq('category', category)
  if (state === 'live') query = query.or(`expires_at.is.null,expires_at.gte.${today()}`)
  if (state === 'expired') query = query.lt('expires_at', today())

  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1)

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch announcements')
    return c.json({ error: 'Failed to fetch announcements' }, 500)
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

// POST /api/announcements/bulk-delete — soft delete up to 100 announcements
announcements.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('announcements')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete announcements')
    return c.json({ error: 'Failed to delete announcements' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /api/announcements/bulk-pin — pin or unpin up to 100 announcements
announcements.post(
  '/bulk-pin',
  zValidator('json', bulkIdsSchema.extend({ is_pinned: z.boolean() })),
  async (c) => {
    const { ids, is_pinned } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('announcements')
      .update({ is_pinned, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk pin announcements')
      return c.json({ error: 'Failed to update announcements' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// GET /api/announcements/:id — one announcement, for the entry page
announcements.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) return c.json({ error: 'Announcement not found' }, 404)
  return c.json(data)
})

// POST /api/announcements
announcements.post('/', zValidator('json', announcementSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('announcements')
    .insert({ ...body, ...auditCreate(c) })
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to create announcement')
    return c.json({ error: 'Failed to create announcement' }, 500)
  }
  return c.json(data, 201)
})

// PUT /api/announcements/:id — also the pin toggle in the list
announcements.put('/:id', zValidator('json', announcementSchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await supabase
    .from('announcements')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to update announcement')
    return c.json({ error: 'Failed to update announcement' }, 500)
  }
  return c.json(data)
})

// DELETE /api/announcements/:id
announcements.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('announcements')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to delete announcement')
    return c.json({ error: 'Failed to delete announcement' }, 500)
  }
  return c.json({ message: 'Announcement deleted' })
})

export default announcements
