// ─── Inquiries (admin) ────────────────────────────────────────────────────────
// Enquiries arrive through the public landing form (routes/inquiries.ts). Staff list them here,
// move them through new > contacted > enrolled > closed, and can add one taken by phone.

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditDelete, auditUpdate, getActor } from '../lib/audit'
import { logger } from '../lib/logger'
import { orIlike } from '../lib/search'
import { isValidUUID } from '../lib/validation'
import { sortFields, listOrderings, bulkIdsSchema } from '../lib/listQuery'

const inquiriesAdmin = new Hono()

const statusEnum = z.enum(['new', 'contacted', 'enrolled', 'closed'])

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: statusEnum.or(z.literal('')).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  ...sortFields(['parent_name', 'child_name', 'child_age', 'phone', 'status', 'created_at']),
})

// Same limits as the public form, so a record typed in by staff looks like any other
const inquirySchema = z.object({
  parent_name: z.string().min(1).max(200),
  child_name: z.string().min(1).max(200),
  child_age: z.number().int().min(2).max(7),
  phone: z.string().min(1).max(50),
  message: z.string().max(1000).optional(),
  status: statusEnum.optional(),
})

// GET /api/inquiries — paginated, filtered by status/date/search
inquiriesAdmin.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit, search, status, from, to, sort, order } = c.req.valid('query')

  let query = supabase.from('inquiries').select('*', { count: 'exact' }).is('deleted_at', null)

  for (const [column, options] of listOrderings(sort, order, [
    ['created_at', { ascending: false }],
  ])) {
    query = query.order(column, options)
  }

  if (search) query = query.or(orIlike(['parent_name', 'child_name', 'phone'], search))
  if (status) query = query.eq('status', status)
  if (from) query = query.gte('created_at', from)
  if (to) query = query.lte('created_at', to + 'T23:59:59')

  const { data, count, error } = await query.range((page - 1) * limit, page * limit - 1)
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch inquiries')
    return c.json({ error: 'Failed to fetch inquiries' }, 500)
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

// POST /api/inquiries/bulk-delete — soft delete up to 100 enquiries
inquiriesAdmin.post('/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('inquiries')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete inquiries')
    return c.json({ error: 'Failed to delete inquiries' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /api/inquiries/bulk-status — set one status on up to 100 enquiries
inquiriesAdmin.post(
  '/bulk-status',
  zValidator('json', bulkIdsSchema.extend({ status: statusEnum })),
  async (c) => {
    const { ids, status } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('inquiries')
      .update({ status, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk update inquiry status')
      return c.json({ error: 'Failed to update inquiries' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// GET /api/inquiries/:id — one enquiry, for the entry page
inquiriesAdmin.get('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('inquiries')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()
  if (error || !data) return c.json({ error: 'Inquiry not found' }, 404)
  return c.json(data)
})

// POST /api/inquiries — an enquiry taken by phone or at the door
inquiriesAdmin.post('/', zValidator('json', inquirySchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('inquiries')
    // inquiries has no created_by column (it was built for the public form), so the staff
    // member who typed it in is kept as modified_by
    .insert({ ...body, message: body.message ?? '', modified_by: getActor(c) })
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to create inquiry')
    return c.json({ error: 'Failed to create inquiry' }, 500)
  }
  return c.json(data, 201)
})

// PUT /api/inquiries/:id — correct the details of an enquiry
inquiriesAdmin.put('/:id', zValidator('json', inquirySchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await supabase
    .from('inquiries')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single()

  if (error) {
    logger.error({ error: error.message }, 'Failed to update inquiry')
    return c.json({ error: 'Failed to update inquiry' }, 500)
  }
  return c.json(data)
})

// PUT /api/inquiries/:id/status — update inquiry status
inquiriesAdmin.put(
  '/:id/status',
  zValidator('json', z.object({ status: statusEnum })),
  async (c) => {
    const { id } = c.req.param()
    if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
    const { status } = c.req.valid('json')

    const { data, error } = await supabase
      .from('inquiries')
      .update({ status, ...auditUpdate(c) })
      .eq('id', id)
      .is('deleted_at', null)
      .select()
      .single()

    if (error) {
      logger.error({ error: error.message }, 'Failed to update inquiry status')
      return c.json({ error: 'Failed to update inquiry status' }, 500)
    }
    return c.json(data)
  }
)

// DELETE /api/inquiries/:id
inquiriesAdmin.delete('/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('inquiries')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)

  if (error) {
    logger.error({ error: error.message }, 'Failed to delete inquiry')
    return c.json({ error: 'Failed to delete inquiry' }, 500)
  }
  return c.json({ message: 'Inquiry deleted' })
})

export default inquiriesAdmin
