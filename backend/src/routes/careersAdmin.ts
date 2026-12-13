// ─── Careers Admin ────────────────────────────────────────────────────────────
// CRUD for job postings + job applications management (admin-only, auth required).

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditCreate, auditUpdate, auditDelete } from '../lib/audit'
import { isValidUUID } from '../lib/validation'
import { logger } from '../lib/logger'
import { orIlike } from '../lib/search'
import { sortFields, listOrderings, bulkIdsSchema, type Ordering } from '../lib/listQuery'

const careersAdmin = new Hono()

// ── Job Postings ─────────────────────────────────────────────────────────────
// The website lists the published ones (careers.ts GET /postings) in display order,
// newest first within an order.

const postingTypeEnum = z.enum(['full_time', 'part_time', 'contract', 'internship'])
const postingStatusEnum = z.enum(['draft', 'published', 'closed'])

const postingsPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['draft', 'published', 'closed', '']).optional(),
  type: z.enum(['full_time', 'part_time', 'contract', 'internship', '']).optional(),
  ...sortFields([
    'title',
    'type',
    'department',
    'status',
    'display_order',
    'salary_min',
    'created_at',
  ]),
})

// The order the website shows them in
const POSTINGS_ORDER: Ordering[] = [
  ['display_order', { ascending: true }],
  ['created_at', { ascending: false }],
]

// GET /postings — paginated, filtered by status, type and search
careersAdmin.get('/postings', zValidator('query', postingsPaginationSchema), async (c) => {
  const { page, limit, search, status, type, sort, order } = c.req.valid('query')

  let query = supabase.from('job_postings').select('*', { count: 'exact' }).is('deleted_at', null)

  const orderings = listOrderings(sort, order, POSTINGS_ORDER)
  // Ties in order, status or type read newest first, as on the website
  if (sort === 'display_order' || sort === 'status' || sort === 'type') {
    orderings.splice(1, 0, ['created_at', { ascending: false }])
  }
  for (const [column, options] of orderings) query = query.order(column, options)

  if (search) query = query.or(orIlike(['title', 'department'], search))
  if (status) query = query.eq('status', status)
  if (type) query = query.eq('type', type)

  const { data, count, error } = await query.range((page - 1) * limit, page * limit - 1)
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch postings')
    return c.json({ error: 'Failed to fetch postings' }, 500)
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

const postingFields = {
  title: z.string().min(1).max(200),
  type: postingTypeEnum,
  // null clears department, requirements or pay on an edit
  department: z.string().max(200).nullable().optional(),
  description: z.string().min(1).max(5000),
  requirements: z.string().max(5000).nullable().optional(),
  salary_min: z.number().min(0).max(1_000_000).nullable().optional(),
  salary_max: z.number().min(0).max(1_000_000).nullable().optional(),
  status: postingStatusEnum,
  display_order: z.number().int().min(0).max(9999),
}

/** A top of the range below its bottom is refused */
const payInOrder = (p: { salary_min?: number | null; salary_max?: number | null }) =>
  p.salary_min == null || p.salary_max == null || p.salary_max >= p.salary_min
const payMessage = { message: 'Top of the range is below the bottom', path: ['salary_max'] }

const createPostingSchema = z
  .object({
    ...postingFields,
    status: postingFields.status.default('draft'),
    display_order: postingFields.display_order.default(0),
  })
  .refine(payInOrder, payMessage)

const updatePostingSchema = z.object(postingFields).partial().refine(payInOrder, payMessage)

// POST /postings/bulk-delete — soft delete up to 100 postings
careersAdmin.post('/postings/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('job_postings')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete postings')
    return c.json({ error: 'Failed to delete postings' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// POST /postings/bulk-status — publish, close or draft up to 100 postings
careersAdmin.post(
  '/postings/bulk-status',
  zValidator('json', bulkIdsSchema.extend({ status: postingStatusEnum })),
  async (c) => {
    const { ids, status } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('job_postings')
      .update({ status, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk update posting status')
      return c.json({ error: 'Failed to update postings' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// GET /postings/:id — one posting, for the entry page
careersAdmin.get('/postings/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('job_postings')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()

  if (error || !data) return c.json({ error: 'Posting not found' }, 404)
  return c.json(data)
})

// POST /postings — create posting
careersAdmin.post('/postings', zValidator('json', createPostingSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('job_postings')
    .insert({ ...body, ...auditCreate(c) })
    .select()
    .single()
  if (error) {
    logger.error({ error: error.message }, 'Failed to create posting')
    return c.json({ error: 'Failed to create posting' }, 500)
  }
  return c.json(data, 201)
})

// PUT /postings/:id — update posting (also the status select in the list)
careersAdmin.put('/postings/:id', zValidator('json', updatePostingSchema), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('job_postings')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select()
    .single()
  if (error) {
    logger.error({ error: error.message }, 'Failed to update posting')
    return c.json({ error: 'Failed to update posting' }, 500)
  }
  return c.json(data)
})

// DELETE /postings/:id — soft-delete
careersAdmin.delete('/postings/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('job_postings')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)
  if (error) {
    logger.error({ error: error.message }, 'Failed to delete posting')
    return c.json({ error: 'Failed to delete posting' }, 500)
  }
  return c.json({ success: true })
})

// ── Job Applications ─────────────────────────────────────────────────────────
// Applicants send these through the website (careers.ts POST /). Staff move them through
// the statuses and can correct a contact detail; the resume file is never changed here.

const applicationStatusEnum = z.enum(['new', 'reviewed', 'interviewed', 'hired', 'rejected'])

const applicationsPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['new', 'reviewed', 'interviewed', 'hired', 'rejected', '']).optional(),
  posting_id: z.string().uuid().optional().or(z.literal('')),
  ...sortFields(['applicant_name', 'email', 'status', 'created_at']),
})

// Newest first
const APPLICATIONS_ORDER: Ordering[] = [['created_at', { ascending: false }]]

/** Flattens the joined posting into posting_title */
function withPostingTitle(row: Record<string, unknown>) {
  const { job_postings, ...rest } = row
  return {
    ...rest,
    posting_title: (job_postings as { title?: string } | null)?.title ?? null,
  }
}

// GET /applications — paginated list
careersAdmin.get('/applications', zValidator('query', applicationsPaginationSchema), async (c) => {
  const { page, limit, search, status, posting_id, sort, order } = c.req.valid('query')

  let query = supabase
    .from('job_applications')
    .select('*, job_postings(title)', { count: 'exact' })
    .is('deleted_at', null)

  const orderings = listOrderings(sort, order, APPLICATIONS_ORDER)
  // Ties in status read newest first
  if (sort === 'status') orderings.splice(1, 0, ['created_at', { ascending: false }])
  for (const [column, options] of orderings) query = query.order(column, options)

  if (search) query = query.or(orIlike(['applicant_name', 'email', 'phone'], search))
  if (status) query = query.eq('status', status)
  if (posting_id) query = query.eq('posting_id', posting_id)

  const { data, count, error } = await query.range((page - 1) * limit, page * limit - 1)
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch applications')
    return c.json({ error: 'Failed to fetch applications' }, 500)
  }

  return c.json({
    data: (data ?? []).map(withPostingTitle),
    meta: {
      total: count ?? 0,
      page,
      limit,
      totalPages: Math.ceil((count ?? 0) / limit),
    },
  })
})

// POST /applications/bulk-status — move up to 100 applications to one status
careersAdmin.post(
  '/applications/bulk-status',
  zValidator('json', bulkIdsSchema.extend({ status: applicationStatusEnum })),
  async (c) => {
    const { ids, status } = sanitiseStrings(c.req.valid('json'))
    const { data, error } = await supabase
      .from('job_applications')
      .update({ status, ...auditUpdate(c) })
      .in('id', ids)
      .is('deleted_at', null)
      .select('id')

    if (error) {
      logger.error({ error: error.message }, 'Failed to bulk update application status')
      return c.json({ error: 'Failed to update applications' }, 500)
    }
    return c.json({ updated: data?.length ?? 0 })
  }
)

// POST /applications/bulk-delete — soft delete up to 100 applications
careersAdmin.post('/applications/bulk-delete', zValidator('json', bulkIdsSchema), async (c) => {
  const { ids } = sanitiseStrings(c.req.valid('json'))
  const { data, error } = await supabase
    .from('job_applications')
    .update(auditDelete(c))
    .in('id', ids)
    .is('deleted_at', null)
    .select('id')

  if (error) {
    logger.error({ error: error.message }, 'Failed to bulk delete applications')
    return c.json({ error: 'Failed to delete applications' }, 500)
  }
  return c.json({ updated: data?.length ?? 0 })
})

// GET /applications/:id — single application
careersAdmin.get('/applications/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { data, error } = await supabase
    .from('job_applications')
    .select('*, job_postings(title)')
    .eq('id', id)
    .is('deleted_at', null)
    .single()
  if (error) {
    if (error.code === 'PGRST116') return c.json({ error: 'Not found' }, 404)
    logger.error({ error: error.message }, 'Failed to fetch applications')
    return c.json({ error: 'Failed to fetch applications' }, 500)
  }
  return c.json(withPostingTitle(data as Record<string, unknown>))
})

// PUT /applications/:id — correct the applicant's details, the posting or the status
const updateApplicationSchema = z
  .object({
    posting_id: z.string().uuid(),
    applicant_name: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(200),
    phone: z.string().trim().min(1).max(50),
    // null clears it
    cover_message: z.string().max(2000).nullable(),
    status: applicationStatusEnum,
  })
  .partial()

careersAdmin.put('/applications/:id', zValidator('json', updateApplicationSchema), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  // A move to another posting must land on a live one
  if (body.posting_id) {
    const { data: posting, error: postingError } = await supabase
      .from('job_postings')
      .select('id')
      .eq('id', body.posting_id)
      .is('deleted_at', null)
      .maybeSingle()
    if (postingError) {
      logger.error({ error: postingError.message }, 'Failed to check posting')
      return c.json({ error: 'Failed to update application' }, 500)
    }
    if (!posting) return c.json({ error: 'Posting not found' }, 400)
  }

  const { data, error } = await supabase
    .from('job_applications')
    .update({ ...body, ...auditUpdate(c) })
    .eq('id', id)
    .is('deleted_at', null)
    .select('*, job_postings(title)')
    .single()
  if (error) {
    if (error.code === 'PGRST116') return c.json({ error: 'Not found' }, 404)
    logger.error({ error: error.message }, 'Failed to update application')
    return c.json({ error: 'Failed to update application' }, 500)
  }
  return c.json(withPostingTitle(data as Record<string, unknown>))
})

// PUT /applications/:id/status — update application status (kept for older clients)
careersAdmin.put(
  '/applications/:id/status',
  zValidator('json', z.object({ status: applicationStatusEnum })),
  async (c) => {
    const { id } = c.req.param()
    if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
    const { status } = c.req.valid('json')

    const { data, error } = await supabase
      .from('job_applications')
      .update({ status, ...auditUpdate(c) })
      .eq('id', id)
      .is('deleted_at', null)
      .select()
      .single()

    if (error) {
      logger.error({ error: error.message }, 'Failed to update application status')
      return c.json({ error: 'Failed to update application status' }, 500)
    }
    return c.json(data)
  }
)

// DELETE /applications/:id — soft-delete
careersAdmin.delete('/applications/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const { error } = await supabase
    .from('job_applications')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)
  if (error) {
    logger.error({ error: error.message }, 'Failed to delete application')
    return c.json({ error: 'Failed to delete application' }, 500)
  }
  return c.json({ success: true })
})

export default careersAdmin
