import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { Hono } from 'hono'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import careersAdmin from './careersAdmin'

// Wrap careersAdmin with fake auth middleware
const app = new Hono()
app.use('*', async (c, next) => {
  c.set('user' as never, { id: 'user-1', email: 'test@example.com' })
  await next()
})
app.route('/', careersAdmin)

const VALID_POSTING_ID = '00000000-0000-0000-0000-000000000001'
const VALID_APPLICATION_ID = '00000000-0000-0000-0000-000000000002'

const VALID_POSTING = {
  title: 'Kindergarten Teacher',
  type: 'full_time',
  description: 'We are looking for an enthusiastic teacher.',
  department: 'Education',
  requirements: 'Diploma in Early Childhood Education',
  salary_min: 2500,
  salary_max: 3500,
}

const SAMPLE_POSTINGS = [
  {
    id: 'p-1',
    title: 'Kindergarten Teacher',
    type: 'full_time',
    department: 'Education',
    description: 'Teaching role',
    status: 'published',
    display_order: 1,
    created_at: '2025-06-01T10:00:00Z',
  },
  {
    id: 'p-2',
    title: 'Admin Assistant',
    type: 'part_time',
    department: 'Administration',
    description: 'Office support',
    status: 'draft',
    display_order: 2,
    created_at: '2025-06-02T10:00:00Z',
  },
]

const SAMPLE_APPLICATIONS = [
  {
    id: 'a-1',
    posting_id: 'p-1',
    applicant_name: 'Ali Hassan',
    email: 'ali@example.com',
    phone: '012-345-6789',
    cover_message: 'Interested in teaching.',
    status: 'new',
    created_at: '2025-07-01T10:00:00Z',
    job_postings: { title: 'Kindergarten Teacher' },
  },
  {
    id: 'a-2',
    posting_id: 'p-2',
    applicant_name: 'Siti Aminah',
    email: 'siti@example.com',
    phone: '019-876-5432',
    cover_message: 'Looking for admin work.',
    status: 'reviewed',
    created_at: '2025-07-02T10:00:00Z',
    job_postings: { title: 'Admin Assistant' },
  },
]

beforeEach(() => {
  clearMockResponses()
  setMockResponse('job_postings', { data: SAMPLE_POSTINGS, error: null, count: 2 })
  setMockResponse('job_applications', { data: SAMPLE_APPLICATIONS, error: null, count: 2 })
})

// ── Job Postings ────────────────────────────────────────────────────────────

const json = (body: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Records the arguments of every call to one query method on a table */
async function capture(method: string, run: () => unknown, table = 'job_postings') {
  const calls: unknown[][] = []
  const originalFrom = mockSupabase.from
  mockSupabase.from = (name: string) => {
    const chain = originalFrom(name)
    if (name === table) {
      chain[method] = (...args: unknown[]) => {
        calls.push(args)
        return chain
      }
    }
    return chain
  }
  try {
    await run()
  } finally {
    mockSupabase.from = originalFrom
  }
  return calls
}

describe('GET /postings — paginated list', () => {
  test('returns paginated response with meta', async () => {
    const res = await app.request('/postings')
    expect(res.status).toBe(200)

    const body = await res.json()
    expect(body.data).toHaveLength(2)
    expect(body.meta.total).toBe(2)
    expect(body.meta.page).toBe(1)
    expect(body.meta.limit).toBe(20)
    expect(body.meta.totalPages).toBe(1)
    expect(body.data[0].title).toBe('Kindergarten Teacher')
  })

  test('defaults to website order, newest first within an order, id last', async () => {
    const orders = await capture('order', () => app.request('/postings'))
    expect(orders.map(([col]) => col)).toEqual(['display_order', 'created_at', 'id'])
    expect(orders[0][1]).toEqual({ ascending: true })
    expect(orders[1][1]).toEqual({ ascending: false })
  })

  test('sorts by a whitelisted column', async () => {
    const orders = await capture('order', () => app.request('/postings?sort=title&order=desc'))
    expect(orders[0]).toEqual(['title', { ascending: false }])
    expect(orders.at(-1)?.[0]).toBe('id')
  })

  test('breaks status ties newest first', async () => {
    const orders = await capture('order', () => app.request('/postings?sort=status&order=asc'))
    expect(orders.map(([col]) => col)).toEqual(['status', 'created_at', 'id'])
  })

  test('rejects a sort column outside the whitelist', async () => {
    const res = await app.request('/postings?sort=description')
    expect(res.status).toBe(400)
  })

  test('caps limit at 100', async () => {
    expect((await app.request('/postings?limit=100')).status).toBe(200)
    expect((await app.request('/postings?limit=101')).status).toBe(400)
  })

  test('searches title and department through orIlike', async () => {
    const ors = await capture('or', () => app.request('/postings?search=teach'))
    expect(ors).toHaveLength(1)
    expect(String(ors[0][0])).toContain('title.ilike')
    expect(String(ors[0][0])).toContain('department.ilike')
  })

  test('filters by status and type', async () => {
    const eqs = await capture('eq', () => app.request('/postings?status=published&type=part_time'))
    expect(eqs).toContainEqual(['status', 'published'])
    expect(eqs).toContainEqual(['type', 'part_time'])
  })

  test('ignores empty filters', async () => {
    const eqs = await capture('eq', () => app.request('/postings?status=&type='))
    expect(eqs).toHaveLength(0)
  })

  test('rejects an unknown type filter', async () => {
    const res = await app.request('/postings?type=freelance')
    expect(res.status).toBe(400)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'query failed' }, count: 0 })

    const res = await app.request('/postings')
    expect(res.status).toBe(500)
    const body = await res.json()
    expect(body.error).toBe('Failed to fetch postings')
    expect(JSON.stringify(body)).not.toContain('query failed')
  })
})

describe('GET /postings/:id — one posting', () => {
  test('returns the posting', async () => {
    setMockResponse('job_postings', { data: SAMPLE_POSTINGS[0], error: null })
    const res = await app.request(`/postings/${VALID_POSTING_ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).title).toBe('Kindergarten Teacher')
  })

  test('skips deleted postings', async () => {
    setMockResponse('job_postings', { data: SAMPLE_POSTINGS[0], error: null })
    const iss = await capture('is', () => app.request(`/postings/${VALID_POSTING_ID}`))
    expect(iss).toContainEqual(['deleted_at', null])
  })

  test('returns 404 when not found', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'no rows' } })
    const res = await app.request(`/postings/${VALID_POSTING_ID}`)
    expect(res.status).toBe(404)
  })

  test('returns 400 on invalid UUID', async () => {
    const res = await app.request('/postings/not-a-uuid')
    expect(res.status).toBe(400)
  })
})

describe('POST /postings — create posting', () => {
  test('creates posting and returns 201', async () => {
    setMockResponse('job_postings', {
      data: { id: 'p-new', ...VALID_POSTING, status: 'draft' },
      error: null,
    })

    const res = await app.request('/postings', { method: 'POST', ...json(VALID_POSTING) })
    expect(res.status).toBe(201)
    expect((await res.json()).title).toBe('Kindergarten Teacher')
  })

  test('defaults to a draft at order 0 and stamps the creator', async () => {
    setMockResponse('job_postings', { data: { id: 'p-new' }, error: null })
    const inserts = await capture('insert', () =>
      app.request('/postings', { method: 'POST', ...json(VALID_POSTING) })
    )
    const row = inserts[0][0] as Record<string, unknown>
    expect(row.status).toBe('draft')
    expect(row.display_order).toBe(0)
    expect(row.created_by).toBe('user-1')
  })

  test('strips HTML from text fields', async () => {
    setMockResponse('job_postings', { data: { id: 'p-new' }, error: null })
    const inserts = await capture('insert', () =>
      app.request('/postings', {
        method: 'POST',
        ...json({ ...VALID_POSTING, title: '<b>Teacher</b>' }),
      })
    )
    expect((inserts[0][0] as Record<string, unknown>).title).toBe('Teacher')
  })

  test('rejects missing title', async () => {
    const { title: _, ...body } = VALID_POSTING
    const res = await app.request('/postings', { method: 'POST', ...json(body) })
    expect(res.status).toBe(400)
  })

  test('rejects invalid type enum', async () => {
    const res = await app.request('/postings', {
      method: 'POST',
      ...json({ ...VALID_POSTING, type: 'freelance' }),
    })
    expect(res.status).toBe(400)
  })

  test('rejects a pay range whose top is below its bottom', async () => {
    const res = await app.request('/postings', {
      method: 'POST',
      ...json({ ...VALID_POSTING, salary_min: 3000, salary_max: 2000 }),
    })
    expect(res.status).toBe(400)
  })

  test('accepts a single figure and no pay at all', async () => {
    setMockResponse('job_postings', { data: { id: 'p-new' }, error: null })
    const single = await app.request('/postings', {
      method: 'POST',
      ...json({ ...VALID_POSTING, salary_min: 2500, salary_max: null }),
    })
    expect(single.status).toBe(201)
    const none = await app.request('/postings', {
      method: 'POST',
      ...json({ ...VALID_POSTING, salary_min: null, salary_max: null }),
    })
    expect(none.status).toBe(201)
  })

  test('rejects an order above 9999', async () => {
    const res = await app.request('/postings', {
      method: 'POST',
      ...json({ ...VALID_POSTING, display_order: 10000 }),
    })
    expect(res.status).toBe(400)
  })

  test('returns a generic 500 on database error', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'insert failed' } })
    const res = await app.request('/postings', { method: 'POST', ...json(VALID_POSTING) })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to create posting')
  })
})

describe('PUT /postings/:id — update posting', () => {
  test('updates posting and returns 200', async () => {
    setMockResponse('job_postings', {
      data: { ...SAMPLE_POSTINGS[0], title: 'Senior Teacher' },
      error: null,
    })

    const res = await app.request(`/postings/${VALID_POSTING_ID}`, {
      method: 'PUT',
      ...json({ title: 'Senior Teacher' }),
    })
    expect(res.status).toBe(200)
    expect((await res.json()).title).toBe('Senior Teacher')
  })

  test('takes a status on its own, for the list select', async () => {
    setMockResponse('job_postings', { data: SAMPLE_POSTINGS[0], error: null })
    const updates = await capture('update', () =>
      app.request(`/postings/${VALID_POSTING_ID}`, { method: 'PUT', ...json({ status: 'closed' }) })
    )
    const row = updates[0][0] as Record<string, unknown>
    expect(row.status).toBe('closed')
    expect(row.modified_by).toBe('user-1')
    expect(row.title).toBeUndefined()
  })

  test('clears department and pay with null', async () => {
    setMockResponse('job_postings', { data: SAMPLE_POSTINGS[0], error: null })
    const updates = await capture('update', () =>
      app.request(`/postings/${VALID_POSTING_ID}`, {
        method: 'PUT',
        ...json({ department: null, salary_min: null, salary_max: null }),
      })
    )
    const row = updates[0][0] as Record<string, unknown>
    expect(row.department).toBeNull()
    expect(row.salary_min).toBeNull()
  })

  test('rejects a pay range whose top is below its bottom', async () => {
    const res = await app.request(`/postings/${VALID_POSTING_ID}`, {
      method: 'PUT',
      ...json({ salary_min: 3000, salary_max: 2000 }),
    })
    expect(res.status).toBe(400)
  })

  test('returns 400 on invalid UUID', async () => {
    const res = await app.request('/postings/not-a-uuid', {
      method: 'PUT',
      ...json({ title: 'Senior Teacher' }),
    })
    expect(res.status).toBe(400)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'update failed' } })

    const res = await app.request(`/postings/${VALID_POSTING_ID}`, {
      method: 'PUT',
      ...json({ title: 'Senior Teacher' }),
    })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to update posting')
  })
})

describe('DELETE /postings/:id — soft-delete posting', () => {
  test('soft-deletes posting and returns 200', async () => {
    setMockResponse('job_postings', { data: null, error: null })

    const res = await app.request(`/postings/${VALID_POSTING_ID}`, { method: 'DELETE' })
    expect(res.status).toBe(200)
    expect((await res.json()).success).toBe(true)
  })

  test('stamps deleted_by instead of deleting the row', async () => {
    setMockResponse('job_postings', { data: null, error: null })
    const updates = await capture('update', () =>
      app.request(`/postings/${VALID_POSTING_ID}`, { method: 'DELETE' })
    )
    const row = updates[0][0] as Record<string, unknown>
    expect(row.deleted_by).toBe('user-1')
    expect(row.deleted_at).toBeTruthy()
  })

  test('returns 400 on invalid UUID', async () => {
    const res = await app.request('/postings/not-a-uuid', { method: 'DELETE' })
    expect(res.status).toBe(400)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'delete failed' } })

    const res = await app.request(`/postings/${VALID_POSTING_ID}`, { method: 'DELETE' })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to delete posting')
  })
})

describe('POST /postings/bulk-delete', () => {
  const ids = [VALID_POSTING_ID, '00000000-0000-0000-0000-000000000003']

  test('soft-deletes the live ones and reports the count', async () => {
    setMockResponse('job_postings', { data: [{ id: ids[0] }, { id: ids[1] }], error: null })
    const res = await app.request('/postings/bulk-delete', { method: 'POST', ...json({ ids }) })
    expect(res.status).toBe(200)
    expect((await res.json()).updated).toBe(2)
  })

  test('touches only rows not already deleted', async () => {
    setMockResponse('job_postings', { data: [], error: null })
    const iss = await capture('is', () =>
      app.request('/postings/bulk-delete', { method: 'POST', ...json({ ids }) })
    )
    expect(iss).toContainEqual(['deleted_at', null])
  })

  test('rejects an empty list and non-UUIDs', async () => {
    const empty = await app.request('/postings/bulk-delete', {
      method: 'POST',
      ...json({ ids: [] }),
    })
    expect(empty.status).toBe(400)
    const bad = await app.request('/postings/bulk-delete', {
      method: 'POST',
      ...json({ ids: ['nope'] }),
    })
    expect(bad.status).toBe(400)
  })

  test('returns a generic 500 on database error', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'boom' } })
    const res = await app.request('/postings/bulk-delete', { method: 'POST', ...json({ ids }) })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to delete postings')
  })
})

describe('POST /postings/bulk-status', () => {
  const ids = [VALID_POSTING_ID]

  test('sets the status and stamps the editor', async () => {
    setMockResponse('job_postings', { data: [{ id: ids[0] }], error: null })
    const updates = await capture('update', () =>
      app.request('/postings/bulk-status', {
        method: 'POST',
        ...json({ ids, status: 'published' }),
      })
    )
    const row = updates[0][0] as Record<string, unknown>
    expect(row.status).toBe('published')
    expect(row.modified_by).toBe('user-1')
  })

  test('reports how many changed', async () => {
    setMockResponse('job_postings', { data: [{ id: ids[0] }], error: null })
    const res = await app.request('/postings/bulk-status', {
      method: 'POST',
      ...json({ ids, status: 'closed' }),
    })
    expect(res.status).toBe(200)
    expect((await res.json()).updated).toBe(1)
  })

  test('rejects an unknown status', async () => {
    const res = await app.request('/postings/bulk-status', {
      method: 'POST',
      ...json({ ids, status: 'archived' }),
    })
    expect(res.status).toBe(400)
  })

  test('returns a generic 500 on database error', async () => {
    setMockResponse('job_postings', { data: null, error: { message: 'boom' } })
    const res = await app.request('/postings/bulk-status', {
      method: 'POST',
      ...json({ ids, status: 'draft' }),
    })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to update postings')
  })
})

// ── Job Applications ────────────────────────────────────────────────────────

describe('GET /applications — paginated list', () => {
  test('returns paginated list with posting_title', async () => {
    const res = await app.request('/applications')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta.total).toBe(2)
    expect(json.meta.page).toBe(1)
    expect(json.meta.limit).toBe(20)
    expect(json.data[0].posting_title).toBe('Kindergarten Teacher')
    expect(json.data[1].posting_title).toBe('Admin Assistant')
    // job_postings nested object should be flattened out
    expect(json.data[0].job_postings).toBeUndefined()
  })

  test('filters by status', async () => {
    setMockResponse('job_applications', {
      data: [SAMPLE_APPLICATIONS[0]],
      error: null,
      count: 1,
    })

    const res = await app.request('/applications?status=new')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(1)
    expect(json.meta.total).toBe(1)
    expect(json.data[0].status).toBe('new')
  })

  test('filters by posting_id', async () => {
    setMockResponse('job_applications', {
      data: [SAMPLE_APPLICATIONS[0]],
      error: null,
      count: 1,
    })

    const res = await app.request('/applications?posting_id=00000000-0000-0000-0000-000000000001')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(1)
    expect(json.meta.total).toBe(1)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('job_applications', {
      data: null,
      error: { message: 'query failed' },
      count: 0,
    })

    const res = await app.request('/applications')
    expect(res.status).toBe(500)

    const json = await res.json()
    expect(json.error).toBe('Failed to fetch applications')
  })
})

describe('GET /applications/:id — single application', () => {
  test('returns single application with posting_title', async () => {
    setMockResponse('job_applications', {
      data: SAMPLE_APPLICATIONS[0],
      error: null,
    })

    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.applicant_name).toBe('Ali Hassan')
    expect(json.posting_title).toBe('Kindergarten Teacher')
    expect(json.job_postings).toBeUndefined()
  })

  test('returns 400 on invalid UUID', async () => {
    const res = await app.request('/applications/not-a-uuid')
    expect(res.status).toBe(400)
  })

  test('returns 404 when not found', async () => {
    setMockResponse('job_applications', {
      data: null,
      error: { message: 'Row not found', code: 'PGRST116' },
    })

    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`)
    expect(res.status).toBe(404)

    const json = await res.json()
    expect(json.error).toBe('Not found')
  })
})

describe('PUT /applications/:id/status — update status', () => {
  test('updates status and returns 200', async () => {
    setMockResponse('job_applications', {
      data: { ...SAMPLE_APPLICATIONS[0], status: 'reviewed' },
      error: null,
    })

    const res = await app.request(`/applications/${VALID_APPLICATION_ID}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'reviewed' }),
    })
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.status).toBe('reviewed')
  })

  test('accepts all valid status values', async () => {
    for (const status of ['new', 'reviewed', 'interviewed', 'hired', 'rejected']) {
      setMockResponse('job_applications', {
        data: { ...SAMPLE_APPLICATIONS[0], status },
        error: null,
      })

      const res = await app.request(`/applications/${VALID_APPLICATION_ID}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      expect(res.status).toBe(200)
    }
  })

  test('returns 400 on invalid UUID', async () => {
    const res = await app.request('/applications/not-a-uuid/status', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'reviewed' }),
    })
    expect(res.status).toBe(400)
  })

  test('rejects invalid status value', async () => {
    const res = await app.request(`/applications/${VALID_APPLICATION_ID}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'invalid' }),
    })
    expect(res.status).toBe(400)
  })
})

describe('DELETE /applications/:id — soft-delete application', () => {
  test('soft-deletes application and returns 200', async () => {
    setMockResponse('job_applications', { data: null, error: null })

    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, { method: 'DELETE' })
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.success).toBe(true)
  })

  test('returns 400 on invalid UUID', async () => {
    const res = await app.request('/applications/not-a-uuid', { method: 'DELETE' })
    expect(res.status).toBe(400)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('job_applications', { data: null, error: { message: 'delete failed' } })

    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, { method: 'DELETE' })
    expect(res.status).toBe(500)

    const json = await res.json()
    expect(json.error).toBe('Failed to delete application')
  })
})

describe('GET /applications — sort, search and filters', () => {
  test('defaults to newest first, id last', async () => {
    const orders = await capture('order', () => app.request('/applications'), 'job_applications')
    expect(orders.map(([col]) => col)).toEqual(['created_at', 'id'])
    expect(orders[0][1]).toEqual({ ascending: false })
  })

  test('sorts by name and breaks status ties newest first', async () => {
    const byName = await capture(
      'order',
      () => app.request('/applications?sort=applicant_name&order=asc'),
      'job_applications'
    )
    expect(byName[0]).toEqual(['applicant_name', { ascending: true }])
    const byStatus = await capture(
      'order',
      () => app.request('/applications?sort=status'),
      'job_applications'
    )
    expect(byStatus.map(([col]) => col)).toEqual(['status', 'created_at', 'id'])
  })

  test('rejects a sort column outside the whitelist', async () => {
    const res = await app.request('/applications?sort=resume_url')
    expect(res.status).toBe(400)
  })

  test('searches name, email and phone through orIlike', async () => {
    const ors = await capture(
      'or',
      () => app.request('/applications?search=ali,(x)'),
      'job_applications'
    )
    expect(ors).toHaveLength(1)
    const filter = String(ors[0][0])
    expect(filter).toContain('applicant_name.ilike')
    expect(filter).toContain('email.ilike')
    expect(filter).toContain('phone.ilike')
  })

  test('ignores an empty posting filter and rejects a bad one', async () => {
    const eqs = await capture(
      'eq',
      () => app.request('/applications?posting_id=&status='),
      'job_applications'
    )
    expect(eqs).toHaveLength(0)
    expect((await app.request('/applications?posting_id=nope')).status).toBe(400)
  })

  test('caps limit at 100', async () => {
    expect((await app.request('/applications?limit=101')).status).toBe(400)
  })
})

describe('PUT /applications/:id — correct an application', () => {
  test('updates the details and returns the flattened row', async () => {
    setMockResponse('job_applications', { data: SAMPLE_APPLICATIONS[0], error: null })
    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ phone: '012-000 1111', status: 'reviewed' }),
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.posting_title).toBe('Kindergarten Teacher')
    expect(body.job_postings).toBeUndefined()
  })

  test('stamps the editor and never takes a resume path', async () => {
    setMockResponse('job_applications', { data: SAMPLE_APPLICATIONS[0], error: null })
    const updates = await capture(
      'update',
      () =>
        app.request(`/applications/${VALID_APPLICATION_ID}`, {
          method: 'PUT',
          ...json({ applicant_name: 'Ali', resume_url: 'other/file.pdf' }),
        }),
      'job_applications'
    )
    const row = updates[0][0] as Record<string, unknown>
    expect(row.applicant_name).toBe('Ali')
    expect(row.modified_by).toBe('user-1')
    expect(row.resume_url).toBeUndefined()
  })

  test('clears the cover message with null', async () => {
    setMockResponse('job_applications', { data: SAMPLE_APPLICATIONS[0], error: null })
    const updates = await capture(
      'update',
      () =>
        app.request(`/applications/${VALID_APPLICATION_ID}`, {
          method: 'PUT',
          ...json({ cover_message: null }),
        }),
      'job_applications'
    )
    expect((updates[0][0] as Record<string, unknown>).cover_message).toBeNull()
  })

  test('rejects a bad email and an empty name', async () => {
    const badEmail = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ email: 'not-an-email' }),
    })
    expect(badEmail.status).toBe(400)
    const noName = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ applicant_name: '   ' }),
    })
    expect(noName.status).toBe(400)
  })

  test('refuses a move to a posting that does not exist', async () => {
    setMockResponse('job_postings', { data: null, error: null })
    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ posting_id: VALID_POSTING_ID }),
    })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Posting not found')
  })

  test('moves to a live posting', async () => {
    setMockResponse('job_postings', { data: { id: VALID_POSTING_ID }, error: null })
    setMockResponse('job_applications', { data: SAMPLE_APPLICATIONS[0], error: null })
    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ posting_id: VALID_POSTING_ID }),
    })
    expect(res.status).toBe(200)
  })

  test('returns 404 when the application is gone', async () => {
    setMockResponse('job_applications', { data: null, error: { code: 'PGRST116', message: 'x' } })
    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ status: 'hired' }),
    })
    expect(res.status).toBe(404)
  })

  test('returns 400 on invalid UUID and a generic 500 on error', async () => {
    const bad = await app.request('/applications/nope', {
      method: 'PUT',
      ...json({ status: 'hired' }),
    })
    expect(bad.status).toBe(400)
    setMockResponse('job_applications', { data: null, error: { message: 'secret detail' } })
    const res = await app.request(`/applications/${VALID_APPLICATION_ID}`, {
      method: 'PUT',
      ...json({ status: 'hired' }),
    })
    expect(res.status).toBe(500)
    const body = await res.json()
    expect(body.error).toBe('Failed to update application')
    expect(JSON.stringify(body)).not.toContain('secret detail')
  })
})

describe('POST /applications/bulk-status and /applications/bulk-delete', () => {
  const ids = [VALID_APPLICATION_ID, '00000000-0000-0000-0000-000000000004']

  test('bulk status sets one status and reports the count', async () => {
    setMockResponse('job_applications', { data: [{ id: ids[0] }, { id: ids[1] }], error: null })
    const updates = await capture(
      'update',
      () =>
        app.request('/applications/bulk-status', {
          method: 'POST',
          ...json({ ids, status: 'rejected' }),
        }),
      'job_applications'
    )
    expect((updates[0][0] as Record<string, unknown>).status).toBe('rejected')
    const res = await app.request('/applications/bulk-status', {
      method: 'POST',
      ...json({ ids, status: 'rejected' }),
    })
    expect((await res.json()).updated).toBe(2)
  })

  test('bulk status rejects an unknown status', async () => {
    const res = await app.request('/applications/bulk-status', {
      method: 'POST',
      ...json({ ids, status: 'archived' }),
    })
    expect(res.status).toBe(400)
  })

  test('bulk delete soft-deletes live rows only', async () => {
    setMockResponse('job_applications', { data: [{ id: ids[0] }], error: null })
    const iss = await capture(
      'is',
      () => app.request('/applications/bulk-delete', { method: 'POST', ...json({ ids }) }),
      'job_applications'
    )
    expect(iss).toContainEqual(['deleted_at', null])
    const updates = await capture(
      'update',
      () => app.request('/applications/bulk-delete', { method: 'POST', ...json({ ids }) }),
      'job_applications'
    )
    expect((updates[0][0] as Record<string, unknown>).deleted_by).toBe('user-1')
  })

  test('both return generic 500s', async () => {
    setMockResponse('job_applications', { data: null, error: { message: 'boom' } })
    const a = await app.request('/applications/bulk-status', {
      method: 'POST',
      ...json({ ids, status: 'new' }),
    })
    expect((await a.json()).error).toBe('Failed to update applications')
    const b = await app.request('/applications/bulk-delete', { method: 'POST', ...json({ ids }) })
    expect((await b.json()).error).toBe('Failed to delete applications')
  })

  test('both reject an empty list', async () => {
    const res = await app.request('/applications/bulk-delete', {
      method: 'POST',
      ...json({ ids: [] }),
    })
    expect(res.status).toBe(400)
  })
})
