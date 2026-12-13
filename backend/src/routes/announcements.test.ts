import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import announcements from './announcements'

const ID = '00000000-0000-0000-0000-0000000000b1'
const OTHER_ID = '00000000-0000-0000-0000-0000000000b2'

beforeEach(() => clearMockResponses())

const send = (method: string, path: string, json?: unknown) =>
  announcements.request(path, {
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

describe('GET / — list announcements', () => {
  test('returns paginated response', async () => {
    setMockResponse('announcements', {
      data: [
        { id: '1', title: 'Holiday', category: 'holiday', is_pinned: true },
        { id: '2', title: 'Reminder', category: 'reminder', is_pinned: false },
      ],
      error: null,
      count: 2,
    })

    const res = await announcements.request('/')
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta.total).toBe(2)
  })

  test('returns empty when no announcements', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const json = await (await announcements.request('/')).json()
    expect(json.data).toEqual([])
    expect(json.meta.totalPages).toBe(0)
  })

  test('generic 500 on database error', async () => {
    setMockResponse('announcements', { data: null, error: { message: 'connection lost' } })
    const res = await announcements.request('/')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch announcements')
  })
})

describe('GET / — pagination', () => {
  test('defaults to page 1, limit 20', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const json = await (await announcements.request('/')).json()
    expect(json.meta.page).toBe(1)
    expect(json.meta.limit).toBe(20)
  })

  test('custom page and limit reflected in meta, totalPages rounds up', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 45 })
    const json = await (await announcements.request('/?page=3&limit=10')).json()
    expect(json.meta).toEqual({ total: 45, page: 3, limit: 10, totalPages: 5 })
  })

  test('accepts 100 rows a page (export and select all) and refuses more', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    expect((await announcements.request('/?limit=100')).status).toBe(200)
    expect((await announcements.request('/?limit=101')).status).toBe(400)
  })

  test('rejects page < 1', async () => {
    expect((await announcements.request('/?page=0')).status).toBe(400)
  })
})

// ── GET / — sort and filters ────────────────────────────────────────────────

describe('GET / — sort and filters', () => {
  test('pinned first, newest next, unless a column is asked for', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      expect((await announcements.request('/')).status).toBe(200)
      expect((await announcements.request('/?sort=title&order=asc')).status).toBe(200)
    })
    expect(orders).toEqual([
      ['is_pinned', { ascending: false }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
      ['title', { ascending: true }],
      ['id', { ascending: true }],
    ])
  })

  test('sorting by pinned keeps newest first within each group', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const orders = await capture('order', () => announcements.request('/?sort=is_pinned&order=asc'))
    expect(orders).toEqual([
      ['is_pinned', { ascending: true }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
    ])
  })

  test('rejects a column that is not whitelisted, and a bad order', async () => {
    expect((await announcements.request('/?sort=deleted_by')).status).toBe(400)
    expect((await announcements.request('/?sort=title&order=sideways')).status).toBe(400)
  })

  test('live keeps those with no end date or one not passed; expired the rest', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const today = new Date().toISOString().split('T')[0]
    const ors = await capture('or', () => announcements.request('/?state=live'))
    expect(ors).toEqual([[`expires_at.is.null,expires_at.gte.${today}`]])
    const lts = await capture('lt', () => announcements.request('/?state=expired'))
    expect(lts).toEqual([['expires_at', today]])
    expect((await announcements.request('/?state=soon')).status).toBe(400)
  })

  test('filters by category and refuses an unknown one', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const eqs = await capture('eq', () => announcements.request('/?category=holiday'))
    expect(eqs).toEqual([['category', 'holiday']])
    expect((await announcements.request('/?category=party')).status).toBe(400)
  })

  test('search text with PostgREST reserved characters is quoted, not spliced in', async () => {
    setMockResponse('announcements', { data: [], error: null, count: 0 })
    const ors = await capture('or', () =>
      announcements.request(`/?search=${encodeURIComponent('Raya, open')}`)
    )
    expect(ors).toEqual([['title.ilike."%Raya, open%",body.ilike."%Raya, open%"']])
  })
})

// ── One announcement: read, add, change, delete ─────────────────────────────

describe('GET, POST, PUT, DELETE one announcement', () => {
  const body = { title: 'Sports Day', body: 'Annual sports day event', category: 'event' }

  test('GET /:id returns the announcement, 404 when missing', async () => {
    setMockResponse('announcements', { data: { id: ID, ...body }, error: null })
    const res = await announcements.request(`/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).title).toBe('Sports Day')

    setMockResponse('announcements', { data: null, error: { message: 'no rows' } })
    expect((await announcements.request(`/${ID}`)).status).toBe(404)
  })

  test('POST creates with 201, unpinned and general by default', async () => {
    setMockResponse('announcements', { data: { id: ID, ...body }, error: null })
    const inserts = await capture('insert', async () => {
      expect((await send('POST', '/', { title: 'Hi', body: 'There' })).status).toBe(201)
    })
    expect(inserts[0][0]).toEqual(
      expect.objectContaining({ title: 'Hi', body: 'There', category: 'general', is_pinned: false })
    )
  })

  test('POST rejects a missing title, an unknown category, a bad date and a bad link', async () => {
    expect((await send('POST', '/', { body: 'No title' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, category: 'party' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, expires_at: '31/12/2026' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, image_url: 'not a link' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, title: 'x'.repeat(201) })).status).toBe(400)
  })

  test('PUT updates part of one, and null clears the banner and the end date', async () => {
    setMockResponse('announcements', { data: { id: ID, ...body, is_pinned: true }, error: null })
    const updates = await capture('update', async () => {
      const res = await send('PUT', `/${ID}`, {
        is_pinned: true,
        image_url: null,
        expires_at: null,
      })
      expect(res.status).toBe(200)
      expect((await res.json()).is_pinned).toBe(true)
    })
    expect(updates[0][0]).toEqual(
      expect.objectContaining({ is_pinned: true, image_url: null, expires_at: null })
    )
    // A partial update never fills in defaults over what is stored
    expect(updates[0][0]).not.toHaveProperty('category')
  })

  test('DELETE soft deletes', async () => {
    setMockResponse('announcements', { data: null, error: null })
    const res = await send('DELETE', `/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).message).toBe('Announcement deleted')
  })

  test('generic 500s', async () => {
    setMockResponse('announcements', { data: null, error: { message: 'secret detail' } })
    for (const [method, path, json, message] of [
      ['POST', '/', body, 'Failed to create announcement'],
      ['PUT', `/${ID}`, { title: 'New' }, 'Failed to update announcement'],
      ['DELETE', `/${ID}`, undefined, 'Failed to delete announcement'],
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
    const res = await send(method, path, method === 'PUT' ? { title: 'New' } : undefined)
    expect(res.status).toBe(400)
  })
})

// ── Bulk ────────────────────────────────────────────────────────────────────

describe('POST /bulk-delete and /bulk-pin', () => {
  test('both return how many rows changed', async () => {
    setMockResponse('announcements', { data: [{ id: ID }, { id: OTHER_ID }], error: null })
    const del = await send('POST', '/bulk-delete', { ids: [ID, OTHER_ID] })
    expect(del.status).toBe(200)
    expect((await del.json()).updated).toBe(2)
    const pin = await send('POST', '/bulk-pin', { ids: [ID, OTHER_ID], is_pinned: true })
    expect(pin.status).toBe(200)
    expect((await pin.json()).updated).toBe(2)
  })

  test.each([
    ['/bulk-delete', { ids: [] }],
    ['/bulk-delete', { ids: ['x'] }],
    ['/bulk-delete', { ids: Array(101).fill(ID) }],
    ['/bulk-pin', { ids: [ID] }],
    ['/bulk-pin', { ids: [ID], is_pinned: 'yes' }],
    ['/bulk-pin', { ids: [], is_pinned: true }],
  ])('%s rejects %j', async (path, json) => {
    expect((await send('POST', path, json)).status).toBe(400)
  })

  test('generic 500 when the update fails', async () => {
    setMockResponse('announcements', { data: null, error: { message: 'secret detail' } })
    const del = await send('POST', '/bulk-delete', { ids: [ID] })
    expect(del.status).toBe(500)
    expect((await del.json()).error).toBe('Failed to delete announcements')
    const pin = await send('POST', '/bulk-pin', { ids: [ID], is_pinned: false })
    expect(pin.status).toBe(500)
    expect((await pin.json()).error).toBe('Failed to update announcements')
  })
})
