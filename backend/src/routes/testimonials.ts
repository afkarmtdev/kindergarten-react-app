// ─── Testimonials (admin) ─────────────────────────────────────────────────────
// Quotes from parents for the landing page. The website shows the visible ones
// (index.ts /api/public/testimonials) in display order, newest first within an order.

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

const testimonials = new Hono()

const testimonialSchema = z.object({
  parent_name: z.string().min(1).max(200),
  // null clears the role or the photo on an edit
  parent_role: z.string().max(200).nullable().optional(),
  quote: z.string().min(1).max(2000),
  avatar_url: z.string().url().max(1000).nullable().optional(),
  display_order: z.number().int().min(0).max(9999).default(0),
  is_visible: z.boolean().default(true),
})

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  /** shown: on the website. hidden: kept but not shown */
  visibility: z.enum(['shown', 'hidden', '']).optional(),
  ...sortFields(['parent_name', 'parent_role', 'display_order', 'is_visible', 'created_at']),
})

// The order the website shows them in
const DEFAULT_ORDER: Ordering[] = [
  ['display_order', { ascending: true }],
  ['created_at', { ascending: false }],
]

// GET /api/testimonials — paginated, filtered by visibility and search
testimonials.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, visibility, sort, order } = c.req.valid('query')

  let query = supabase.from('testimonials').select('*', { count: 'exact' }).is('deleted_at', null)

  const orderings = listOrderings(sort, order, DEFAULT_ORDER)
  // Ties in display order (often all 0) read newest first, as on the website
  if (sort === 'display_order' || sort === 'is_visible') {
    orderings.splice(1, 0, ['created_at', { ascending: false }])
  }
  for (const [column, options] of orderings) query = query.order(column, options)

  if (search) query = query.or(orIlike(['parent_name', 'parent_role', 'quote'], search))
  if (visibility === 'shown') query = query.eq('is_visible', true)
  if (visibility === 'hidden') query = query.eq('is_visible', false)

  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1)

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch testimonials')
    return c.json({ error: 'Failed to fetch testimonials' }, 500)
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

// POST /api/testimonials/bulk-delete — soft delete up to 100 testimonials
testimonials.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('testimonials')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete testimonials')
    return c.json({ error: 'Failed to delete testimonials' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /api/testimonials/bulk-visibility — show or hide up to 100 testimonials
testimonials.post(
  '/bulk-visibility',
  zValidator('json', bulkIdsSchema.extend({ is_visible: z.boolean() })),
  async (c) => {
    const { ids, is_visible } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('testimonials')
      .update({ is_visible, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk update testimonial visibility')
      return c.json({ error: 'Failed to update testimonials' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// GET /api/testimonials/:id — one testimonial, for the entry page
testimonials.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('testimonials')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) return c.json({ error: 'Testimonial not found' }, 404)
  return c.json(data)
})

// POST /api/testimonials
testimonials.post('/', zValidator('json', testimonialSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('testimonials')
    .insert({ ...body, ...auditCreate(c) })
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to create testimonial')
    return c.json({ error: 'Failed to create testimonial' }, 500)
  }
  return c.json(data, 201)
})

// PUT /api/testimonials/:id — also the show/hide toggle in the list
testimonials.put('/:id', zValidator('json', testimonialSchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await supabase
    .from('testimonials')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to update testimonial')
    return c.json({ error: 'Failed to update testimonial' }, 500)
  }
  return c.json(data)
})

// DELETE /api/testimonials/:id
testimonials.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('testimonials')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to delete testimonial')
    return c.json({ error: 'Failed to delete testimonial' }, 500)
  }
  return c.json({ message: 'Testimonial deleted' })
})

export default testimonials
