// ─── Gallery (admin) ──────────────────────────────────────────────────────────
// Photos for the landing page gallery. The website shows the visible ones
// (index.ts /api/public/gallery) in display order, newest first within an order:
// every one in the desktop strip, the first six on phones, and the first one in
// the hero when the school has no video.

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditCreate, auditUpdate, auditDelete } from '../lib/audit'
import { logger } from '../lib/logger'
import { isValidUUID } from '../lib/validation'
import { sortFields, listOrderings, bulkIdsSchema, type Ordering } from '../lib/listQuery'

const gallery = new Hono()

const gallerySchema = z.object({
  photo_url: z.string().url().max(1000),
  // null clears the caption on an edit
  caption: z.string().max(300).nullable().optional(),
  display_order: z.number().int().min(0).max(9999).default(0),
  is_visible: z.boolean().default(true),
})

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  /** shown: on the website. hidden: kept but not shown */
  visibility: z.enum(['shown', 'hidden', '']).optional(),
  ...sortFields(['caption', 'display_order', 'is_visible', 'created_at']),
})

// The order the website shows them in
const DEFAULT_ORDER: Ordering[] = [
  ['display_order', { ascending: true }],
  ['created_at', { ascending: false }],
]

// GET /api/gallery — paginated, filtered by visibility and caption
gallery.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, visibility, sort, order } = c.req.valid('query')

  let query = supabase.from('gallery_items').select('*', { count: 'exact' }).is('deleted_at', null)

  const orderings = listOrderings(sort, order, DEFAULT_ORDER)
  // Ties in display order (often all 0) read newest first, as on the website
  if (sort === 'display_order' || sort === 'is_visible') {
    orderings.splice(1, 0, ['created_at', { ascending: false }])
  }
  for (const [column, options] of orderings) query = query.order(column, options)

  if (search) query = query.ilike('caption', `%${search}%`)
  if (visibility === 'shown') query = query.eq('is_visible', true)
  if (visibility === 'hidden') query = query.eq('is_visible', false)

  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1)

  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch gallery')
    return c.json({ error: 'Failed to fetch gallery' }, 500)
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

// POST /api/gallery/bulk-delete — soft delete up to 100 photos
gallery.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('gallery_items')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete gallery photos')
    return c.json({ error: 'Failed to delete photos' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /api/gallery/bulk-visibility — show or hide up to 100 photos
gallery.post(
  '/bulk-visibility',
  zValidator('json', bulkIdsSchema.extend({ is_visible: z.boolean() })),
  async (c) => {
    const { ids, is_visible } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('gallery_items')
      .update({ is_visible, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk update gallery visibility')
      return c.json({ error: 'Failed to update photos' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// GET /api/gallery/:id — one photo, for the entry page
gallery.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('gallery_items')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) return c.json({ error: 'Photo not found' }, 404)
  return c.json(data)
})

// POST /api/gallery
gallery.post('/', zValidator('json', gallerySchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('gallery_items')
    .insert({ ...body, ...auditCreate(c) })
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to add photo')
    return c.json({ error: 'Failed to add photo' }, 500)
  }
  return c.json(data, 201)
})

// PUT /api/gallery/:id — also the show/hide toggle in the list
gallery.put('/:id', zValidator('json', gallerySchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await supabase
    .from('gallery_items')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to update photo')
    return c.json({ error: 'Failed to update photo' }, 500)
  }
  return c.json(data)
})

// DELETE /api/gallery/:id
gallery.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('gallery_items')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to delete photo')
    return c.json({ error: 'Failed to delete photo' }, 500)
  }
  return c.json({ message: 'Gallery item deleted' })
})

export default gallery
