import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import inquiriesAdmin from './inquiriesAdmin'

const SAMPLE_INQUIRIES = [
  {
    id: '1',
    parent_name: 'Pn. Siti',
    child_name: 'Aisha',
    child_age: 4,
    phone: '0123456789',
    message: 'Interested',
    created_at: '2025-01-01T10:00:00Z',
  },
  {
    id: '2',
    parent_name: 'En. Ahmad',
    child_name: 'Haziq',
    child_age: 5,
    phone: '0187654321',
    message: '',
    created_at: '2025-01-02T10:00:00Z',
  },
]

const INQUIRY_ID = '00000000-0000-0000-0000-0000000000a1'
const OTHER_ID = '00000000-0000-0000-0000-0000000000a2'

beforeEach(() => clearMockResponses())

// ── GET / — list inquiries ────────────────────────────────────────────────────

describe('GET / — list inquiries', () => {
  test('returns paginated response', async () => {
    setMockResponse('inquiries', { data: SAMPLE_INQUIRIES, error: null, count: 2 })

    const res = await inquiriesAdmin.request('/')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta.total).toBe(2)
    expect(json.data[0].parent_name).toBe('Pn. Siti')
  })

  test('returns 500 on database error', async () => {
    setMockResponse('inquiries', { data: null, error: { message: 'query failed' }, count: 0 })

    const res = await inquiriesAdmin.request('/')
    expect(res.status).toBe(500)
  })

  test('returns empty data array when no inquiries', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 0 })

    const res = await inquiriesAdmin.request('/')
    const json = await res.json()
    expect(json.data).toEqual([])
    expect(json.meta.total).toBe(0)
    expect(json.meta.totalPages).toBe(0)
  })
})

// ── GET / — pagination ────────────────────────────────────────────────────────

describe('GET / — pagination', () => {
  test('defaults to page 1, limit 20', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 0 })

    const res = await inquiriesAdmin.request('/')
    const json = await res.json()
    expect(json.meta.page).toBe(1)
    expect(json.meta.limit).toBe(20)
  })

  test('custom page and limit reflected in meta', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 45 })

    const res = await inquiriesAdmin.request('/?page=2&limit=10')
    const json = await res.json()
    expect(json.meta).toEqual({ total: 45, page: 2, limit: 10, totalPages: 5 })
  })

  test('totalPages rounds up', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 21 })

    const res = await inquiriesAdmin.request('/?limit=20')
    const json = await res.json()
    expect(json.meta.totalPages).toBe(2)
  })

  test('rejects limit above 100', async () => {
    const res = await inquiriesAdmin.request('/?limit=101')
    expect(res.status).toBe(400)
  })

  test('rejects page below 1', async () => {
    const res = await inquiriesAdmin.request('/?page=0')
    expect(res.status).toBe(400)
  })
})

// ── GET / — search ────────────────────────────────────────────────────────────

describe('GET / — search', () => {
  test('returns matching results when search param provided', async () => {
    setMockResponse('inquiries', {
      data: [SAMPLE_INQUIRIES[0]],
      error: null,
      count: 1,
    })

    const res = await inquiriesAdmin.request('/?search=Siti')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(1)
    expect(json.meta.total).toBe(1)
  })

  test('returns empty results when search matches nothing', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 0 })

    const res = await inquiriesAdmin.request('/?search=nonexistent')
    const json = await res.json()
    expect(json.data).toEqual([])
    expect(json.meta.total).toBe(0)
  })
})

// ── PUT /:id/status — update inquiry status ─────────────────────────────────

describe('PUT /:id/status — update inquiry status', () => {
  test('updates status and returns updated inquiry', async () => {
    setMockResponse('inquiries', {
      data: { ...SAMPLE_INQUIRIES[0], status: 'contacted' },
      error: null,
    })

    const res = await inquiriesAdmin.request(`/${INQUIRY_ID}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'contacted' }),
    })

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.status).toBe('contacted')
  })

  test('accepts all valid status values', async () => {
    for (const status of ['new', 'contacted', 'enrolled', 'closed']) {
      setMockResponse('inquiries', {
        data: { ...SAMPLE_INQUIRIES[0], status },
        error: null,
      })

      const res = await inquiriesAdmin.request(`/${INQUIRY_ID}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      expect(res.status).toBe(200)
    }
  })

  test('rejects invalid status value', async () => {
    const res = await inquiriesAdmin.request(`/${INQUIRY_ID}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'invalid' }),
    })
    expect(res.status).toBe(400)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('inquiries', {
      data: null,
      error: { message: 'update failed' },
    })

    const res = await inquiriesAdmin.request(`/${INQUIRY_ID}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'contacted' }),
    })

    expect(res.status).toBe(500)
    const json = await res.json()
    expect(json.error).toBe('Failed to update inquiry status')
  })
})

// ── Sort ────────────────────────────────────────────────────────────────────

describe('GET / — sort and page size', () => {
  test('orders newest first unless a column is asked for', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 0 })
    const orders: unknown[][] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      chain.order = (...args: unknown[]) => {
        orders.push(args)
        return chain
      }
      return chain
    }
    try {
      expect((await inquiriesAdmin.request('/')).status).toBe(200)
      expect((await inquiriesAdmin.request('/?sort=parent_name&order=asc')).status).toBe(200)
    } finally {
      mockSupabase.from = originalFrom
    }
    expect(orders).toEqual([
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
      ['parent_name', { ascending: true }],
      ['id', { ascending: true }],
    ])
  })

  test('rejects a column that is not whitelisted, and a bad order', async () => {
    expect((await inquiriesAdmin.request('/?sort=deleted_by')).status).toBe(400)
    expect((await inquiriesAdmin.request('/?sort=status&order=sideways')).status).toBe(400)
  })

  test('search text with PostgREST reserved characters is quoted, not spliced in', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 0 })
    const filters: unknown[] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      chain.or = (filter: unknown) => {
        filters.push(filter)
        return chain
      }
      return chain
    }
    try {
      await inquiriesAdmin.request(`/?search=${encodeURIComponent('Ali, Abu')}`)
    } finally {
      mockSupabase.from = originalFrom
    }
    expect(filters).toEqual([
      'parent_name.ilike."%Ali, Abu%",child_name.ilike."%Ali, Abu%",phone.ilike."%Ali, Abu%"',
    ])
  })

  test('accepts 100 rows a page (export and select all) and refuses more', async () => {
    setMockResponse('inquiries', { data: [], error: null, count: 0 })
    expect((await inquiriesAdmin.request('/?limit=100')).status).toBe(200)
    expect((await inquiriesAdmin.request('/?limit=101')).status).toBe(400)
  })
})

// ── One enquiry: read, add, correct, delete ─────────────────────────────────

describe('GET, POST, PUT, DELETE one inquiry', () => {
  const body = { parent_name: 'Pn. Siti', child_name: 'Aisha', child_age: 4, phone: '0123456789' }
  const send = (method: string, path: string, json?: unknown) =>
    inquiriesAdmin.request(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: json === undefined ? undefined : JSON.stringify(json),
    })

  test('GET /:id returns the enquiry, 404 when missing', async () => {
    setMockResponse('inquiries', { data: { id: INQUIRY_ID, ...body }, error: null })
    const res = await inquiriesAdmin.request(`/${INQUIRY_ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).child_name).toBe('Aisha')

    setMockResponse('inquiries', { data: null, error: { message: 'no rows' } })
    expect((await inquiriesAdmin.request(`/${INQUIRY_ID}`)).status).toBe(404)
  })

  test('POST creates one with an empty message by default', async () => {
    setMockResponse('inquiries', { data: { id: INQUIRY_ID, ...body }, error: null })
    const inserts: unknown[] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      chain.insert = (row: unknown) => {
        inserts.push(row)
        return chain
      }
      return chain
    }
    try {
      expect((await send('POST', '/', body)).status).toBe(201)
    } finally {
      mockSupabase.from = originalFrom
    }
    expect(inserts).toEqual([expect.objectContaining({ ...body, message: '' })])
  })

  test('POST rejects a missing name, an age outside 2 to 7 and an unknown status', async () => {
    expect((await send('POST', '/', { ...body, parent_name: '' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, child_age: 9 })).status).toBe(400)
    expect((await send('POST', '/', { ...body, status: 'maybe' })).status).toBe(400)
  })

  test('PUT updates part of an enquiry', async () => {
    setMockResponse('inquiries', { data: { id: INQUIRY_ID, ...body, phone: '011' }, error: null })
    const res = await send('PUT', `/${INQUIRY_ID}`, { phone: '011' })
    expect(res.status).toBe(200)
    expect((await res.json()).phone).toBe('011')
  })

  test('DELETE soft deletes', async () => {
    setMockResponse('inquiries', { data: null, error: null })
    const res = await send('DELETE', `/${INQUIRY_ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).message).toBe('Inquiry deleted')
  })

  test('generic 500s', async () => {
    setMockResponse('inquiries', { data: null, error: { message: 'secret detail' } })
    for (const [method, path, json, message] of [
      ['POST', '/', body, 'Failed to create inquiry'],
      ['PUT', `/${INQUIRY_ID}`, { phone: '011' }, 'Failed to update inquiry'],
      ['DELETE', `/${INQUIRY_ID}`, undefined, 'Failed to delete inquiry'],
    ] as const) {
      const res = await send(method, path, json)
      expect(res.status).toBe(500)
      expect((await res.json()).error).toBe(message)
    }
  })

  test.each([
    ['GET', '/not-a-uuid'],
    ['PUT', '/not-a-uuid'],
    ['PUT', '/not-a-uuid/status'],
    ['DELETE', '/not-a-uuid'],
  ])('%s %s returns 400', async (method, path) => {
    const res = await send(method, path, method === 'PUT' ? { status: 'closed' } : undefined)
    expect(res.status).toBe(400)
  })
})

// ── Bulk ────────────────────────────────────────────────────────────────────

describe('POST /bulk-delete and /bulk-status', () => {
  const post = (path: string, json: unknown) =>
    inquiriesAdmin.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(json),
    })

  test('both return how many rows changed', async () => {
    setMockResponse('inquiries', { data: [{ id: INQUIRY_ID }, { id: OTHER_ID }], error: null })
    const del = await post('/bulk-delete', { ids: [INQUIRY_ID, OTHER_ID] })
    expect(del.status).toBe(200)
    expect((await del.json()).updated).toBe(2)
    const status = await post('/bulk-status', { ids: [INQUIRY_ID, OTHER_ID], status: 'contacted' })
    expect(status.status).toBe(200)
    expect((await status.json()).updated).toBe(2)
  })

  test.each([
    ['/bulk-delete', { ids: [] }],
    ['/bulk-delete', { ids: ['x'] }],
    ['/bulk-delete', { ids: Array(101).fill(INQUIRY_ID) }],
    ['/bulk-status', { ids: [INQUIRY_ID] }],
    ['/bulk-status', { ids: [INQUIRY_ID], status: 'maybe' }],
    ['/bulk-status', { ids: [], status: 'closed' }],
  ])('%s rejects %j', async (path, json) => {
    expect((await post(path, json)).status).toBe(400)
  })

  test('generic 500 when the update fails', async () => {
    setMockResponse('inquiries', { data: null, error: { message: 'secret detail' } })
    const del = await post('/bulk-delete', { ids: [INQUIRY_ID] })
    expect(del.status).toBe(500)
    expect((await del.json()).error).toBe('Failed to delete inquiries')
    const status = await post('/bulk-status', { ids: [INQUIRY_ID], status: 'closed' })
    expect(status.status).toBe(500)
    expect((await status.json()).error).toBe('Failed to update inquiries')
  })
})
