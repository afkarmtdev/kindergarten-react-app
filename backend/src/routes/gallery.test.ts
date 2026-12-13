import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import gallery from './gallery'

const ID = '00000000-0000-0000-0000-0000000000d1'
const OTHER_ID = '00000000-0000-0000-0000-0000000000d2'
const PHOTO = 'https://x.supabase.co/storage/v1/object/public/gallery-photos/a.jpg'

beforeEach(() => clearMockResponses())

const send = (method: string, path: string, json?: unknown) =>
  gallery.request(path, {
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

describe('GET / — list gallery photos', () => {
  test('returns paginated response', async () => {
    setMockResponse('gallery_items', {
      data: [
        { id: '1', photo_url: PHOTO, caption: 'Fun day', is_visible: true },
        { id: '2', photo_url: PHOTO, caption: 'Sports', is_visible: false },
      ],
      error: null,
      count: 2,
    })

    const res = await gallery.request('/')
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta.total).toBe(2)
  })

  test('generic 500 on database error', async () => {
    setMockResponse('gallery_items', { data: null, error: { message: 'connection lost' } })
    const res = await gallery.request('/')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch gallery')
  })

  test('defaults to page 1, limit 20; totalPages rounds up', async () => {
    setMockResponse('gallery_items', { data: [], error: null, count: 21 })
    const json = await (await gallery.request('/')).json()
    expect(json.meta).toEqual({ total: 21, page: 1, limit: 20, totalPages: 2 })
  })

  test('accepts 100 rows a page (export and select all) and refuses more', async () => {
    setMockResponse('gallery_items', { data: [], error: null, count: 0 })
    expect((await gallery.request('/?limit=100')).status).toBe(200)
    expect((await gallery.request('/?limit=101')).status).toBe(400)
    expect((await gallery.request('/?page=0')).status).toBe(400)
  })
})

// ── GET / — sort and filters ────────────────────────────────────────────────

describe('GET / — sort and filters', () => {
  test('display order, then newest, unless a column is asked for', async () => {
    setMockResponse('gallery_items', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      expect((await gallery.request('/')).status).toBe(200)
      expect((await gallery.request('/?sort=caption&order=desc')).status).toBe(200)
    })
    expect(orders).toEqual([
      ['display_order', { ascending: true }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
      ['caption', { ascending: false }],
      ['id', { ascending: true }],
    ])
  })

  test('sorting by order or by shown keeps newest first inside each group', async () => {
    setMockResponse('gallery_items', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      await gallery.request('/?sort=display_order&order=desc')
      await gallery.request('/?sort=is_visible&order=asc')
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
    expect((await gallery.request('/?sort=deleted_by')).status).toBe(400)
    expect((await gallery.request('/?sort=photo_url')).status).toBe(400)
    expect((await gallery.request('/?sort=caption&order=up')).status).toBe(400)
  })

  test('shown and hidden filter on is_visible; anything else is refused', async () => {
    setMockResponse('gallery_items', { data: [], error: null, count: 0 })
    const eqs = await capture('eq', async () => {
      await gallery.request('/?visibility=shown')
      await gallery.request('/?visibility=hidden')
      await gallery.request('/?visibility=')
    })
    expect(eqs).toEqual([
      ['is_visible', true],
      ['is_visible', false],
    ])
    expect((await gallery.request('/?visibility=maybe')).status).toBe(400)
  })

  test('search matches the caption', async () => {
    setMockResponse('gallery_items', { data: [], error: null, count: 0 })
    const ilikes = await capture('ilike', () => gallery.request('/?search=sports'))
    expect(ilikes).toEqual([['caption', '%sports%']])
  })
})

// ── One photo: read, add, change, delete ────────────────────────────────────

describe('GET, POST, PUT, DELETE one photo', () => {
  const body = { photo_url: PHOTO, caption: 'Sports day' }

  test('GET /:id returns the photo, 404 when missing', async () => {
    setMockResponse('gallery_items', { data: { id: ID, ...body }, error: null })
    const res = await gallery.request(`/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).caption).toBe('Sports day')

    setMockResponse('gallery_items', { data: null, error: { message: 'no rows' } })
    expect((await gallery.request(`/${ID}`)).status).toBe(404)
  })

  test('POST creates with 201, shown and at order 0 by default, caption stripped of HTML', async () => {
    setMockResponse('gallery_items', { data: { id: ID, ...body }, error: null })
    const inserts = await capture('insert', async () => {
      expect((await send('POST', '/', { ...body, caption: '<b>Sports day</b>' })).status).toBe(201)
    })
    expect(inserts[0][0]).toEqual(
      expect.objectContaining({ ...body, is_visible: true, display_order: 0 })
    )
  })

  test('POST rejects a missing or bad photo link, a long caption and a bad order', async () => {
    expect((await send('POST', '/', { caption: 'No photo' })).status).toBe(400)
    expect((await send('POST', '/', { photo_url: '/photo.jpg' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, caption: 'x'.repeat(301) })).status).toBe(400)
    expect((await send('POST', '/', { ...body, display_order: -1 })).status).toBe(400)
    expect((await send('POST', '/', { ...body, display_order: 10000 })).status).toBe(400)
  })

  test('PUT updates part of one, and null clears the caption', async () => {
    setMockResponse('gallery_items', { data: { id: ID, ...body, is_visible: false }, error: null })
    const updates = await capture('update', async () => {
      const res = await send('PUT', `/${ID}`, { is_visible: false, caption: null })
      expect(res.status).toBe(200)
      expect((await res.json()).is_visible).toBe(false)
    })
    expect(updates[0][0]).toEqual(expect.objectContaining({ is_visible: false, caption: null }))
    // A partial update never fills in defaults over what is stored
    expect(updates[0][0]).not.toHaveProperty('display_order')
  })

  test('PUT refuses to clear the photo', async () => {
    expect((await send('PUT', `/${ID}`, { photo_url: null })).status).toBe(400)
  })

  test('DELETE soft deletes', async () => {
    setMockResponse('gallery_items', { data: null, error: null })
    const res = await send('DELETE', `/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).message).toBe('Gallery item deleted')
  })

  test('generic 500s', async () => {
    setMockResponse('gallery_items', { data: null, error: { message: 'secret detail' } })
    for (const [method, path, json, message] of [
      ['POST', '/', body, 'Failed to add photo'],
      ['PUT', `/${ID}`, { caption: 'New' }, 'Failed to update photo'],
      ['DELETE', `/${ID}`, undefined, 'Failed to delete photo'],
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
    const res = await send(method, path, method === 'PUT' ? { caption: 'New' } : undefined)
    expect(res.status).toBe(400)
  })
})

// ── Bulk ────────────────────────────────────────────────────────────────────

describe('POST /bulk-delete and /bulk-visibility', () => {
  test('both return how many rows changed', async () => {
    setMockResponse('gallery_items', { data: [{ id: ID }, { id: OTHER_ID }], error: null })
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
    setMockResponse('gallery_items', { data: null, error: { message: 'secret detail' } })
    const del = await send('POST', '/bulk-delete', { ids: [ID] })
    expect(del.status).toBe(500)
    expect((await del.json()).error).toBe('Failed to delete photos')
    const vis = await send('POST', '/bulk-visibility', { ids: [ID], is_visible: true })
    expect(vis.status).toBe(500)
    expect((await vis.json()).error).toBe('Failed to update photos')
  })
})
