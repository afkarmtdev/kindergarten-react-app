import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import testimonials from './testimonials'

const ID = '00000000-0000-0000-0000-0000000000c1'
const OTHER_ID = '00000000-0000-0000-0000-0000000000c2'

beforeEach(() => clearMockResponses())

const send = (method: string, path: string, json?: unknown) =>
  testimonials.request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: json === undefined ? undefined : JSON.stringify(json),
  })

/** Record the arguments of every call to one query builder method while `run` is awaited */
async function capture(method: string, run: () => unknown) {
  const calls: unknown[][] = []
  const originalFrom = mockSupabase.from
  mockSupabase.from = (table: string) => {
    const chain = originalFrom(table)
    chain[method] = (...args: unknown[]) => {
      calls.push(args)
      return chain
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

// ── GET / — list ────────────────────────────────────────────────────────────

describe('GET / — list testimonials', () => {
  test('returns paginated response', async () => {
    setMockResponse('testimonials', {
      data: [
        { id: '1', parent_name: 'Puan Siti', quote: 'Wonderful school', is_visible: true },
        { id: '2', parent_name: 'Encik Ali', quote: 'Great teachers', is_visible: false },
      ],
      error: null,
      count: 2,
    })

    const res = await testimonials.request('/')
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta.total).toBe(2)
  })

  test('generic 500 on database error', async () => {
    setMockResponse('testimonials', { data: null, error: { message: 'connection lost' } })
    const res = await testimonials.request('/')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch testimonials')
  })

  test('defaults to page 1, limit 20; totalPages rounds up', async () => {
    setMockResponse('testimonials', { data: [], error: null, count: 21 })
    const json = await (await testimonials.request('/')).json()
    expect(json.meta).toEqual({ total: 21, page: 1, limit: 20, totalPages: 2 })
  })

  test('accepts 100 rows a page (export and select all) and refuses more', async () => {
    setMockResponse('testimonials', { data: [], error: null, count: 0 })
    expect((await testimonials.request('/?limit=100')).status).toBe(200)
    expect((await testimonials.request('/?limit=101')).status).toBe(400)
    expect((await testimonials.request('/?page=0')).status).toBe(400)
  })
})

// ── GET / — sort and filters ────────────────────────────────────────────────

describe('GET / — sort and filters', () => {
  test('display order, then newest, unless a column is asked for', async () => {
    setMockResponse('testimonials', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      expect((await testimonials.request('/')).status).toBe(200)
      expect((await testimonials.request('/?sort=parent_name&order=desc')).status).toBe(200)
    })
    expect(orders).toEqual([
      ['display_order', { ascending: true }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
      ['parent_name', { ascending: false }],
      ['id', { ascending: true }],
    ])
  })

  test('sorting by order or by shown keeps newest first inside each group', async () => {
    setMockResponse('testimonials', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      await testimonials.request('/?sort=display_order&order=desc')
      await testimonials.request('/?sort=is_visible&order=asc')
    })
    expect(orders).toEqual([
      ['display_order', { ascending: false }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
      ['is_visible', { ascending: true }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
    ])
  })

  test('rejects a column that is not whitelisted, and a bad order', async () => {
    expect((await testimonials.request('/?sort=deleted_by')).status).toBe(400)
    expect((await testimonials.request('/?sort=quote')).status).toBe(400)
    expect((await testimonials.request('/?sort=parent_name&order=up')).status).toBe(400)
  })

  test('shown and hidden filter on is_visible; anything else is refused', async () => {
    setMockResponse('testimonials', { data: [], error: null, count: 0 })
    const eqs = await capture('eq', async () => {
      await testimonials.request('/?visibility=shown')
      await testimonials.request('/?visibility=hidden')
      await testimonials.request('/?visibility=')
    })
    expect(eqs).toEqual([
      ['is_visible', true],
      ['is_visible', false],
    ])
    expect((await testimonials.request('/?visibility=maybe')).status).toBe(400)
  })

  test('search text with PostgREST reserved characters is quoted, not spliced in', async () => {
    setMockResponse('testimonials', { data: [], error: null, count: 0 })
    const ors = await capture('or', () =>
      testimonials.request(`/?search=${encodeURIComponent('Siti, (Aisyah)')}`)
    )
    expect(ors).toEqual([
      [
        'parent_name.ilike."%Siti, (Aisyah)%",parent_role.ilike."%Siti, (Aisyah)%",quote.ilike."%Siti, (Aisyah)%"',
      ],
    ])
  })
})

// ── One testimonial: read, add, change, delete ──────────────────────────────

describe('GET, POST, PUT, DELETE one testimonial', () => {
  const body = { parent_name: 'Puan Siti Rahimah', quote: 'The teachers are wonderful.' }

  test('GET /:id returns the testimonial, 404 when missing', async () => {
    setMockResponse('testimonials', { data: { id: ID, ...body }, error: null })
    const res = await testimonials.request(`/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).parent_name).toBe('Puan Siti Rahimah')

    setMockResponse('testimonials', { data: null, error: { message: 'no rows' } })
    expect((await testimonials.request(`/${ID}`)).status).toBe(404)
  })

  test('POST creates with 201, shown and at order 0 by default', async () => {
    setMockResponse('testimonials', { data: { id: ID, ...body }, error: null })
    const inserts = await capture('insert', async () => {
      expect((await send('POST', '/', body)).status).toBe(201)
    })
    expect(inserts[0][0]).toEqual(
      expect.objectContaining({ ...body, is_visible: true, display_order: 0 })
    )
  })

  test('POST rejects a missing name or quote, a bad photo link and a negative order', async () => {
    expect((await send('POST', '/', { quote: 'No name' })).status).toBe(400)
    expect((await send('POST', '/', { parent_name: 'No quote' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, avatar_url: 'not a link' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, display_order: -1 })).status).toBe(400)
    expect((await send('POST', '/', { ...body, quote: 'x'.repeat(2001) })).status).toBe(400)
  })

  test('PUT updates part of one, and null clears the role and the photo', async () => {
    setMockResponse('testimonials', { data: { id: ID, ...body, is_visible: false }, error: null })
    const updates = await capture('update', async () => {
      const res = await send('PUT', `/${ID}`, {
        is_visible: false,
        parent_role: null,
        avatar_url: null,
      })
      expect(res.status).toBe(200)
      expect((await res.json()).is_visible).toBe(false)
    })
    expect(updates[0][0]).toEqual(
      expect.objectContaining({ is_visible: false, parent_role: null, avatar_url: null })
    )
    // A partial update never fills in defaults over what is stored
    expect(updates[0][0]).not.toHaveProperty('display_order')
  })

  test('DELETE soft deletes', async () => {
    setMockResponse('testimonials', { data: null, error: null })
    const res = await send('DELETE', `/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).message).toBe('Testimonial deleted')
  })

  test('generic 500s', async () => {
    setMockResponse('testimonials', { data: null, error: { message: 'secret detail' } })
    for (const [method, path, json, message] of [
      ['POST', '/', body, 'Failed to create testimonial'],
      ['PUT', `/${ID}`, { quote: 'New' }, 'Failed to update testimonial'],
      ['DELETE', `/${ID}`, undefined, 'Failed to delete testimonial'],
    ] as const) {
      const res = await send(method, path, json)
      expect(res.status).toBe(500)
      expect((await res.json()).error).toBe(message)
    }
  })

  test.each([
    ['GET', '/not-a-uuid'],
    ['PUT', '/not-a-uuid'],
    ['DELETE', '/not-a-uuid'],
  ])('%s %s returns 400', async (method, path) => {
    const res = await send(method, path, method === 'PUT' ? { quote: 'New' } : undefined)
    expect(res.status).toBe(400)
  })
})

// ── Bulk ────────────────────────────────────────────────────────────────────

describe('POST /bulk-delete and /bulk-visibility', () => {
  test('both return how many rows changed', async () => {
    setMockResponse('testimonials', { data: [{ id: ID }, { id: OTHER_ID }], error: null })
    const del = await send('POST', '/bulk-delete', { ids: [ID, OTHER_ID] })
    expect(del.status).toBe(200)
    expect((await del.json()).updated).toBe(2)
    const vis = await send('POST', '/bulk-visibility', { ids: [ID, OTHER_ID], is_visible: false })
    expect(vis.status).toBe(200)
    expect((await vis.json()).updated).toBe(2)
  })

  test.each([
    ['/bulk-delete', { ids: [] }],
    ['/bulk-delete', { ids: ['x'] }],
    ['/bulk-delete', { ids: Array(101).fill(ID) }],
    ['/bulk-visibility', { ids: [ID] }],
    ['/bulk-visibility', { ids: [ID], is_visible: 'no' }],
    ['/bulk-visibility', { ids: [], is_visible: true }],
  ])('%s rejects %j', async (path, json) => {
    expect((await send('POST', path, json)).status).toBe(400)
  })

  test('generic 500 when the update fails', async () => {
    setMockResponse('testimonials', { data: null, error: { message: 'secret detail' } })
    const del = await send('POST', '/bulk-delete', { ids: [ID] })
    expect(del.status).toBe(500)
    expect((await del.json()).error).toBe('Failed to delete testimonials')
    const vis = await send('POST', '/bulk-visibility', { ids: [ID], is_visible: true })
    expect(vis.status).toBe(500)
    expect((await vis.json()).error).toBe('Failed to update testimonials')
  })
})
