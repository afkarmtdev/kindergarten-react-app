import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import artWall from './artWall'

const ID = '00000000-0000-0000-0000-0000000000e1'
const OTHER_ID = '00000000-0000-0000-0000-0000000000e2'
const STUDENT = '00000000-0000-0000-0000-0000000000f1'
const PHOTO = 'https://x.supabase.co/storage/v1/object/public/artwork-photos/a.jpg'

beforeEach(() => clearMockResponses())

const send = (method: string, path: string, json?: unknown) =>
  artWall.request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: json === undefined ? undefined : JSON.stringify(json),
  })

/** Record the arguments of every call to one query builder method while `run` is awaited */
async function capture(method: string, run: () => unknown, table = 'art_wall') {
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

// ── GET / — list ────────────────────────────────────────────────────────────

describe('GET / — list artwork', () => {
  test('returns paginated response', async () => {
    setMockResponse('art_wall', {
      data: [
        { id: '1', photo_url: PHOTO, caption: 'Rainbow', student_name: 'Aisyah' },
        { id: '2', photo_url: PHOTO, caption: 'Dinosaur', student_name: null },
      ],
      error: null,
      count: 2,
    })

    const res = await artWall.request('/')
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta.total).toBe(2)
  })

  test('generic 500 on database error', async () => {
    setMockResponse('art_wall', { data: null, error: { message: 'connection lost' } })
    const res = await artWall.request('/')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch artwork')
  })

  test('defaults to page 1, limit 20; totalPages rounds up', async () => {
    setMockResponse('art_wall', { data: [], error: null, count: 21 })
    const json = await (await artWall.request('/')).json()
    expect(json.meta).toEqual({ total: 21, page: 1, limit: 20, totalPages: 2 })
  })

  test('accepts 100 rows a page (export and select all) and refuses more', async () => {
    setMockResponse('art_wall', { data: [], error: null, count: 0 })
    expect((await artWall.request('/?limit=100')).status).toBe(200)
    expect((await artWall.request('/?limit=101')).status).toBe(400)
    expect((await artWall.request('/?page=0')).status).toBe(400)
  })
})

// ── GET / — sort and filters ────────────────────────────────────────────────

describe('GET / — sort and filters', () => {
  test('display order, then newest, unless a column is asked for', async () => {
    setMockResponse('art_wall', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      expect((await artWall.request('/')).status).toBe(200)
      expect((await artWall.request('/?sort=student_name&order=asc')).status).toBe(200)
      expect((await artWall.request('/?sort=artwork_date&order=desc')).status).toBe(200)
    })
    expect(orders).toEqual([
      ['display_order', { ascending: true }],
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
      ['student_name', { ascending: true }],
      ['id', { ascending: true }],
      ['artwork_date', { ascending: false }],
      ['id', { ascending: true }],
    ])
  })

  test('sorting by order or by shown keeps newest first inside each group', async () => {
    setMockResponse('art_wall', { data: [], error: null, count: 0 })
    const orders = await capture('order', async () => {
      await artWall.request('/?sort=display_order&order=desc')
      await artWall.request('/?sort=is_visible&order=asc')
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
    expect((await artWall.request('/?sort=deleted_by')).status).toBe(400)
    expect((await artWall.request('/?sort=tilt_angle')).status).toBe(400)
    expect((await artWall.request('/?sort=caption&order=up')).status).toBe(400)
  })

  test('shown and hidden filter on is_visible; anything else is refused', async () => {
    setMockResponse('art_wall', { data: [], error: null, count: 0 })
    const eqs = await capture('eq', async () => {
      await artWall.request('/?visibility=shown')
      await artWall.request('/?visibility=hidden')
      await artWall.request('/?visibility=')
    })
    expect(eqs).toEqual([
      ['is_visible', true],
      ['is_visible', false],
    ])
    expect((await artWall.request('/?visibility=maybe')).status).toBe(400)
  })

  test('search text with PostgREST reserved characters is quoted, not spliced in', async () => {
    setMockResponse('art_wall', { data: [], error: null, count: 0 })
    const ors = await capture('or', () =>
      artWall.request(`/?search=${encodeURIComponent('Ali, (5)')}`)
    )
    expect(ors).toEqual([['caption.ilike."%Ali, (5)%",student_name.ilike."%Ali, (5)%"']])
  })
})

// ── GET /by-student/:studentId ──────────────────────────────────────────────

describe('GET /by-student/:studentId — one child', () => {
  test('filters on the student, website order, 9 a page by default', async () => {
    setMockResponse('art_wall', { data: [{ id: '1', photo_url: PHOTO }], error: null, count: 1 })
    const eqs = await capture('eq', async () => {
      const res = await artWall.request(`/by-student/${STUDENT}`)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.data).toHaveLength(1)
      expect(json.meta).toEqual({ total: 1, page: 1, limit: 9, totalPages: 1 })
    })
    expect(eqs).toEqual([['student_id', STUDENT]])
  })

  test('400 on a bad id, 500 on a database error', async () => {
    expect((await artWall.request('/by-student/stu-1')).status).toBe(400)
    setMockResponse('art_wall', { data: null, error: { message: 'secret detail' } })
    const res = await artWall.request(`/by-student/${STUDENT}`)
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch artwork')
  })
})

// ── One artwork: read, add, change, delete ──────────────────────────────────

describe('GET, POST, PUT, DELETE one artwork', () => {
  const body = { photo_url: PHOTO, caption: 'Rainbow butterfly' }

  test('GET /:id returns the artwork, 404 when missing', async () => {
    setMockResponse('art_wall', { data: { id: ID, ...body }, error: null })
    const res = await artWall.request(`/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).caption).toBe('Rainbow butterfly')

    setMockResponse('art_wall', { data: null, error: { message: 'no rows' } })
    expect((await artWall.request(`/${ID}`)).status).toBe(404)
  })

  test('POST creates with 201, shown, order 0, artist untouched when none is picked', async () => {
    setMockResponse('art_wall', { data: { id: ID, ...body }, error: null })
    const inserts = await capture('insert', async () => {
      expect(
        (await send('POST', '/', { ...body, caption: '<b>Rainbow butterfly</b>' })).status
      ).toBe(201)
    })
    expect(inserts[0][0]).toEqual(
      expect.objectContaining({ ...body, is_visible: true, display_order: 0 })
    )
    expect(inserts[0][0]).not.toHaveProperty('student_id')
  })

  test('POST copies the picked student name and ignores a name from the client', async () => {
    setMockResponse('students', { data: { full_name: 'Aisyah binti Ahmad' }, error: null })
    setMockResponse('art_wall', { data: { id: ID, ...body }, error: null })
    const inserts = await capture('insert', async () => {
      const res = await send('POST', '/', { ...body, student_id: STUDENT, student_name: 'Fake' })
      expect(res.status).toBe(201)
    })
    expect(inserts[0][0]).toEqual(
      expect.objectContaining({ student_id: STUDENT, student_name: 'Aisyah binti Ahmad' })
    )
  })

  test('POST refuses a student that cannot be found', async () => {
    setMockResponse('students', { data: null, error: { message: 'no rows' } })
    const res = await send('POST', '/', { ...body, student_id: STUDENT })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Student not found')
  })

  test('POST rejects a missing or bad photo, a long caption, a bad date, order or tilt', async () => {
    expect((await send('POST', '/', { caption: 'No photo' })).status).toBe(400)
    expect((await send('POST', '/', { photo_url: 'art.jpg' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, caption: 'x'.repeat(501) })).status).toBe(400)
    expect((await send('POST', '/', { ...body, artwork_date: '12/03/2026' })).status).toBe(400)
    expect((await send('POST', '/', { ...body, display_order: -1 })).status).toBe(400)
    expect((await send('POST', '/', { ...body, tilt_angle: 16 })).status).toBe(400)
    expect((await send('POST', '/', { ...body, student_id: 'stu-1' })).status).toBe(400)
  })

  test('PUT updates part of one; null clears caption, date, tilt and the artist', async () => {
    setMockResponse('art_wall', { data: { id: ID, ...body, is_visible: false }, error: null })
    const updates = await capture('update', async () => {
      const res = await send('PUT', `/${ID}`, {
        is_visible: false,
        caption: null,
        artwork_date: null,
        tilt_angle: null,
        student_id: null,
      })
      expect(res.status).toBe(200)
    })
    expect(updates[0][0]).toEqual(
      expect.objectContaining({
        is_visible: false,
        caption: null,
        artwork_date: null,
        tilt_angle: null,
        student_id: null,
        student_name: null,
      })
    )
    // A partial update never fills in defaults over what is stored
    expect(updates[0][0]).not.toHaveProperty('display_order')
  })

  test('PUT that leaves the artist out keeps the stored name', async () => {
    setMockResponse('art_wall', { data: { id: ID }, error: null })
    const updates = await capture('update', () => send('PUT', `/${ID}`, { caption: 'New' }))
    expect(updates[0][0]).not.toHaveProperty('student_id')
    expect(updates[0][0]).not.toHaveProperty('student_name')
  })

  test('PUT refuses to clear the photo', async () => {
    expect((await send('PUT', `/${ID}`, { photo_url: null })).status).toBe(400)
  })

  test('DELETE soft deletes', async () => {
    setMockResponse('art_wall', { data: null, error: null })
    const res = await send('DELETE', `/${ID}`)
    expect(res.status).toBe(200)
    expect((await res.json()).message).toBe('Art wall item deleted')
  })

  test('generic 500s', async () => {
    setMockResponse('art_wall', { data: null, error: { message: 'secret detail' } })
    for (const [method, path, json, message] of [
      ['POST', '/', body, 'Failed to create artwork'],
      ['PUT', `/${ID}`, { caption: 'New' }, 'Failed to update artwork'],
      ['DELETE', `/${ID}`, undefined, 'Failed to delete artwork'],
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
    setMockResponse('art_wall', { data: [{ id: ID }, { id: OTHER_ID }], error: null })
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
    setMockResponse('art_wall', { data: null, error: { message: 'secret detail' } })
    const del = await send('POST', '/bulk-delete', { ids: [ID] })
    expect(del.status).toBe(500)
    expect((await del.json()).error).toBe('Failed to delete artwork')
    const vis = await send('POST', '/bulk-visibility', { ids: [ID], is_visible: true })
    expect(vis.status).toBe(500)
    expect((await vis.json()).error).toBe('Failed to update artwork')
  })
})
