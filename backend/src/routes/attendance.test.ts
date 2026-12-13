import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { Hono } from 'hono'
import {
  mockSupabase,
  setMockResponse,
  setRpcMockResponse,
  clearMockResponses,
} from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import attendance from './attendance'

const app = new Hono()
app.use('*', async (c, next) => {
  c.set('user' as never, { id: 'user-1', email: 'teacher@example.com' })
  await next()
})
app.route('/api/attendance', attendance)

const STUDENT_ID = '00000000-0000-0000-0000-000000000001'
const OTHER_ID = '00000000-0000-0000-0000-000000000002'
const CLASS_ID = '00000000-0000-0000-0000-000000000003'
const DATE = '2025-03-01'

const mockStudent = {
  id: STUDENT_ID,
  full_name: 'Ali Hassan',
  classrooms: { name: 'Rose' },
  photo_url: null,
}

function post(path: string, body: unknown) {
  return app.request(`/api/attendance${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Records the arguments of every call to one query method on a table */
async function capture(method: string, run: () => unknown, table = 'attendance') {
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

beforeEach(() => clearMockResponses())

// ── GET /date/:date: attendance by date ─────────────────────────────────────

describe('GET /date/:date: attendance by date', () => {
  test('returns paginated attendance records', async () => {
    setMockResponse('attendance', {
      data: [
        { id: '1', student_id: STUDENT_ID, date: DATE, status: 'present' },
        { id: '2', student_id: OTHER_ID, date: DATE, status: 'absent' },
      ],
      error: null,
      count: 2,
    })

    const res = await attendance.request(`/date/${DATE}?page=1&limit=20`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta).toEqual({ total: 2, page: 1, limit: 20, totalPages: 1 })
  })

  test('returns empty when no attendance for date', async () => {
    setMockResponse('attendance', { data: [], error: null, count: 0 })

    const res = await attendance.request('/date/2025-12-25')
    const json = await res.json()
    expect(json.data).toEqual([])
    expect(json.meta).toEqual({ total: 0, page: 1, limit: 20, totalPages: 0 })
  })

  test('returns 500 on database error', async () => {
    setMockResponse('attendance', { data: null, error: { message: 'query failed' } })

    const res = await attendance.request(`/date/${DATE}`)
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch attendance')
  })

  test('rejects a date that is not YYYY-MM-DD', async () => {
    const res = await attendance.request('/date/today')
    expect(res.status).toBe(400)
  })

  test('custom page and limit reflected in meta', async () => {
    setMockResponse('attendance', { data: [], error: null, count: 200 })

    const res = await attendance.request(`/date/${DATE}?page=3&limit=50`)
    const json = await res.json()
    expect(json.meta).toEqual({ total: 200, page: 3, limit: 50, totalPages: 4 })
  })

  test('allows a limit up to 1000, not above', async () => {
    setMockResponse('attendance', { data: [], error: null, count: 500 })
    expect((await attendance.request(`/date/${DATE}?limit=999`)).status).toBe(200)
    expect((await attendance.request(`/date/${DATE}?limit=1001`)).status).toBe(400)
  })

  test('rejects page < 1', async () => {
    const res = await attendance.request(`/date/${DATE}?page=0`)
    expect(res.status).toBe(400)
  })

  test('filters by status; an empty status is no filter; an unknown one is a 400', async () => {
    setMockResponse('attendance', { data: [], error: null, count: 0 })
    const eqs = await capture('eq', () => attendance.request(`/date/${DATE}?status=absent`))
    expect(eqs).toContainEqual(['status', 'absent'])
    expect((await attendance.request(`/date/${DATE}?status=`)).status).toBe(200)
    expect((await attendance.request(`/date/${DATE}?status=unknown`)).status).toBe(400)
  })
})

// ── GET /student/:studentId: attendance by student ──────────────────────────

describe('GET /student/:studentId: attendance by student', () => {
  test('returns paginated history for student', async () => {
    setMockResponse('attendance', {
      data: [
        { id: '1', date: DATE, status: 'present' },
        { id: '2', date: '2025-02-28', status: 'late' },
      ],
      error: null,
      count: 15,
    })

    const res = await attendance.request(`/student/${STUDENT_ID}?page=1&limit=10`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.meta).toEqual({ total: 15, page: 1, limit: 10, totalPages: 2 })
  })

  test('applies the from and to dates', async () => {
    setMockResponse('attendance', { data: [], error: null, count: 0 })
    const gtes = await capture('gte', () =>
      attendance.request(`/student/${STUDENT_ID}?from=2025-03-10&to=2025-03-15`)
    )
    expect(gtes).toEqual([['date', '2025-03-10']])
    const ltes = await capture('lte', () =>
      attendance.request(`/student/${STUDENT_ID}?from=2025-03-10&to=2025-03-15`)
    )
    expect(ltes).toEqual([['date', '2025-03-15']])
  })

  test('defaults to page 1, limit 20', async () => {
    setMockResponse('attendance', { data: [], error: null, count: 0 })
    const res = await attendance.request(`/student/${STUDENT_ID}`)
    expect((await res.json()).meta).toEqual({ total: 0, page: 1, limit: 20, totalPages: 0 })
  })

  test('rejects a student id that is not a UUID', async () => {
    const res = await attendance.request('/student/abc-123')
    expect(res.status).toBe(400)
  })

  test('rejects a bad date, a limit above 100 and page 0', async () => {
    expect((await attendance.request(`/student/${STUDENT_ID}?from=March`)).status).toBe(400)
    expect((await attendance.request(`/student/${STUDENT_ID}?limit=101`)).status).toBe(400)
    expect((await attendance.request(`/student/${STUDENT_ID}?page=0`)).status).toBe(400)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('attendance', { data: null, error: { message: 'boom' } })
    const res = await attendance.request(`/student/${STUDENT_ID}`)
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch attendance')
  })
})

// ── POST /: mark one child ──────────────────────────────────────────────────

describe('POST /: mark one child', () => {
  test('creates attendance with 201', async () => {
    setMockResponse('attendance', {
      data: [{ id: 'new-1', student_id: STUDENT_ID, date: DATE, status: 'present' }],
      error: null,
    })

    const res = await post('', { student_id: STUDENT_ID, date: DATE, status: 'present' })
    expect(res.status).toBe(201)
    expect((await res.json()).id).toBe('new-1')
  })

  test('keeps a note', async () => {
    setMockResponse('attendance', { data: [{ id: 'new-1' }], error: null })
    const upserts = await capture('upsert', () =>
      post('', { student_id: STUDENT_ID, date: DATE, status: 'excused', notes: 'Doctor' })
    )
    const [rows] = upserts[0] as [Record<string, unknown>[]]
    expect(rows[0]).toMatchObject({ status: 'excused', notes: 'Doctor' })
  })

  test('recorded_by is the signed-in staff member, not what the client sends', async () => {
    setMockResponse('attendance', { data: [{ id: 'new-1' }], error: null })
    const upserts = await capture('upsert', () =>
      post('', { student_id: STUDENT_ID, date: DATE, status: 'present', recorded_by: 'someone' })
    )
    const [rows, options] = upserts[0] as [Record<string, unknown>[], unknown]
    expect(rows[0].recorded_by).toBe('teacher@example.com')
    expect(rows[0].created_by).toBe('user-1')
    expect(rows[0].modified_by).toBe('user-1')
    expect(options).toEqual({ onConflict: 'student_id,date' })
  })

  test('rejects an invalid status, a non-UUID student and a bad date', async () => {
    const base = { student_id: STUDENT_ID, date: DATE, status: 'present' }
    expect((await post('', { ...base, status: 'sleeping' })).status).toBe(400)
    expect((await post('', { ...base, student_id: 'not-a-uuid' })).status).toBe(400)
    expect((await post('', { ...base, date: '1/3/2025' })).status).toBe(400)
  })

  test('rejects a note over 500 characters', async () => {
    const res = await post('', {
      student_id: STUDENT_ID,
      date: DATE,
      status: 'late',
      notes: 'x'.repeat(501),
    })
    expect(res.status).toBe(400)
  })

  test('returns a generic 500 on error', async () => {
    setMockResponse('attendance', { data: null, error: { message: 'relation does not exist' } })
    const res = await post('', { student_id: STUDENT_ID, date: DATE, status: 'present' })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to save attendance')
  })
})

// ── POST /bulk: save the register ───────────────────────────────────────────

describe('POST /bulk: save the register', () => {
  const marks = [
    { student_id: STUDENT_ID, date: DATE, status: 'present' },
    { student_id: OTHER_ID, date: DATE, status: 'absent', notes: 'Fever' },
  ]

  test('saves every row and reports the count', async () => {
    setMockResponse('attendance', {
      data: marks.map((m, i) => ({ id: String(i + 1), ...m })),
      error: null,
    })
    const res = await post('/bulk', marks)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ updated: 2 })
  })

  test('accepts all four statuses in one batch', async () => {
    setMockResponse('attendance', { data: [], error: null })
    const ids = [STUDENT_ID, OTHER_ID, CLASS_ID, '00000000-0000-0000-0000-000000000004']
    const statuses = ['present', 'absent', 'late', 'excused']
    const res = await post(
      '/bulk',
      ids.map((student_id, i) => ({ student_id, date: DATE, status: statuses[i] }))
    )
    expect(res.status).toBe(200)
  })

  test('a mark without a note keeps the saved note', async () => {
    setMockResponse('attendance', {
      data: [{ student_id: STUDENT_ID, date: DATE, notes: 'Picked up early' }],
      error: null,
    })
    const upserts = await capture('upsert', () => post('/bulk', marks))
    const [rows] = upserts[0] as [Record<string, unknown>[]]
    expect(rows[0]).toMatchObject({ student_id: STUDENT_ID, notes: 'Picked up early' })
    expect(rows[1]).toMatchObject({ student_id: OTHER_ID, notes: 'Fever' })
  })

  test('an empty note clears it, and no live read is needed', async () => {
    setMockResponse('attendance', { data: [], error: null })
    const run = () =>
      post('/bulk', [{ student_id: STUDENT_ID, date: DATE, status: 'present', notes: '' }])
    const upserts = await capture('upsert', run)
    const [rows] = upserts[0] as [Record<string, unknown>[]]
    expect(rows[0].notes).toBeNull()
    expect(await capture('in', run)).toEqual([])
  })

  test('revives a mark and stamps the session', async () => {
    setMockResponse('attendance', { data: [], error: null })
    const upserts = await capture('upsert', () => post('/bulk', marks))
    const [rows] = upserts[0] as [Record<string, unknown>[]]
    expect(rows[0]).toMatchObject({
      deleted_at: null,
      deleted_by: null,
      recorded_by: 'teacher@example.com',
      created_by: 'user-1',
    })
  })

  test('strips HTML from notes', async () => {
    setMockResponse('attendance', { data: [], error: null })
    const upserts = await capture('upsert', () =>
      post('/bulk', [{ student_id: STUDENT_ID, date: DATE, status: 'late', notes: '<b>Bus</b>' }])
    )
    const [rows] = upserts[0] as [Record<string, unknown>[]]
    expect(rows[0].notes).toBe('Bus')
  })

  test('rejects an empty list, more than 100 rows and the same child twice a day', async () => {
    expect((await post('/bulk', [])).status).toBe(400)
    expect(
      (
        await post(
          '/bulk',
          Array.from({ length: 101 }, () => marks[0])
        )
      ).status
    ).toBe(400)
    expect((await post('/bulk', [marks[0], { ...marks[0], status: 'late' }])).status).toBe(400)
  })

  test('rejects non-UUID ids and bad statuses', async () => {
    expect((await post('/bulk', [{ ...marks[0], student_id: 's1' }])).status).toBe(400)
    expect((await post('/bulk', [{ ...marks[0], status: 'gone' }])).status).toBe(400)
  })

  test('returns a generic 500 on error', async () => {
    setMockResponse('attendance', { data: null, error: { message: 'bulk upsert failed' } })
    const res = await post('/bulk', marks)
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to save attendance')
  })
})

// ── GET /sheet: the register ────────────────────────────────────────────────

describe('GET /sheet: the register', () => {
  const sheet = (query = '') => app.request(`/api/attendance/sheet?date=${DATE}${query}`)

  beforeEach(() => {
    setMockResponse('students', { data: [], error: null, count: 0 })
    setMockResponse('attendance', { data: [], error: null })
  })

  test('needs a YYYY-MM-DD date', async () => {
    expect((await app.request('/api/attendance/sheet')).status).toBe(400)
    expect((await app.request('/api/attendance/sheet?date=2025-3-1')).status).toBe(400)
  })

  test('rejects a bad status, class, limit and sort', async () => {
    expect((await sheet('&status=gone')).status).toBe(400)
    expect((await sheet('&class_id=rose')).status).toBe(400)
    expect((await sheet('&limit=101')).status).toBe(400)
    expect((await sheet('&sort=status')).status).toBe(400)
  })

  test('pairs each child with their mark, or null', async () => {
    setMockResponse('students', {
      data: [mockStudent, { ...mockStudent, id: OTHER_ID, classrooms: null }],
      error: null,
      count: 2,
    })
    setMockResponse('attendance', {
      data: [{ id: 'a1', student_id: STUDENT_ID, date: DATE, status: 'late' }],
      error: null,
    })
    const json = await (await sheet()).json()
    expect(json.data[0].student).toEqual({
      id: STUDENT_ID,
      full_name: 'Ali Hassan',
      class_name: 'Rose',
      photo_url: null,
    })
    expect(json.data[0].record.status).toBe('late')
    expect(json.data[1].student.class_name).toBeNull()
    expect(json.data[1].record).toBeNull()
    expect(json.meta).toEqual({ total: 2, page: 1, limit: 50, totalPages: 1 })
  })

  test('lists active children only, by name, in the class and matching the search', async () => {
    setMockResponse('students', { data: [mockStudent], error: null, count: 1 })
    const eqs = await capture('eq', () => sheet(`&class_id=${CLASS_ID}`), 'students')
    expect(eqs).toContainEqual(['status', 'active'])
    expect(eqs).toContainEqual(['class_id', CLASS_ID])
    const orders = await capture('order', () => sheet(), 'students')
    expect(orders[0]).toEqual(['full_name', { ascending: true }])
    const ilikes = await capture('ilike', () => sheet('&search=ali'), 'students')
    expect(ilikes[0]).toEqual(['full_name', '%ali%'])
  })

  test('a status keeps the children with that mark that day', async () => {
    setMockResponse('attendance', { data: [{ student_id: STUDENT_ID }], error: null })
    setMockResponse('students', { data: [mockStudent], error: null, count: 1 })
    const eqs = await capture('eq', () => sheet('&status=absent'))
    expect(eqs).toContainEqual(['status', 'absent'])
    const ins = await capture('in', () => sheet('&status=absent'), 'students')
    expect(ins[0]).toEqual(['id', [STUDENT_ID]])
  })

  test('a status no child has that day is an empty page', async () => {
    setMockResponse('students', { data: [mockStudent], error: null, count: 1 })
    const json = await (await sheet('&status=excused')).json()
    expect(json.meta.total).toBe(0)
    expect(json.data).toEqual([])
  })

  test('unmarked leaves out every child with a mark that day', async () => {
    setMockResponse('attendance', { data: [{ student_id: STUDENT_ID }], error: null })
    const nots = await capture('not', () => sheet('&status=unmarked'), 'students')
    expect(nots[0]).toEqual(['id', 'in', `(${STUDENT_ID})`])
  })

  test('returns a generic 500 when a query fails', async () => {
    setMockResponse('students', { data: null, error: { message: 'boom' } })
    const res = await sheet()
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch attendance')
  })
})

// ── GET /stats/trend — Attendance trend ──────────────────────────────────────

describe('GET /stats/trend — attendance trend', () => {
  test('returns monthly trend data', async () => {
    setRpcMockResponse('dashboard_attendance_trend', {
      data: [
        { month: '2026-01', total: 500, present: 450, rate: 90 },
        { month: '2026-02', total: 480, present: 432, rate: 90 },
      ],
      error: null,
    })

    const res = await attendance.request('/stats/trend?months=6')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json).toHaveLength(2)

    const jan = json.find((p: { month: string }) => p.month === '2026-01')
    expect(jan.total).toBe(500)
    expect(jan.present).toBe(450)
    expect(jan.rate).toBe(90)

    const feb = json.find((p: { month: string }) => p.month === '2026-02')
    expect(feb.total).toBe(480)
    expect(feb.present).toBe(432)
    expect(feb.rate).toBe(90)
  })

  test('returns empty array when no data', async () => {
    setRpcMockResponse('dashboard_attendance_trend', { data: [], error: null })

    const res = await attendance.request('/stats/trend?months=3')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json).toEqual([])
  })

  test('returns 500 on database error', async () => {
    setRpcMockResponse('dashboard_attendance_trend', {
      data: null,
      error: { message: 'RPC failed' },
    })

    const res = await attendance.request('/stats/trend?months=6')
    expect(res.status).toBe(500)
  })
})

// ── GET /stats/summary — Monthly summary ─────────────────────────────────────

describe('GET /stats/summary — monthly summary', () => {
  test('returns status counts', async () => {
    setRpcMockResponse('dashboard_attendance_summary', {
      data: { present: 15, absent: 3, late: 2, excused: 1 },
      error: null,
    })

    const res = await attendance.request('/stats/summary?month=3&year=2025')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.present).toBe(15)
    expect(json.absent).toBe(3)
    expect(json.late).toBe(2)
  })

  test('returns empty object when no records', async () => {
    setRpcMockResponse('dashboard_attendance_summary', { data: null, error: null })

    const res = await attendance.request('/stats/summary?month=12&year=2025')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json).toEqual({})
  })

  test('returns 500 on database error', async () => {
    setRpcMockResponse('dashboard_attendance_summary', {
      data: null,
      error: { message: 'RPC failed' },
    })

    const res = await attendance.request('/stats/summary?month=3&year=2025')
    expect(res.status).toBe(500)
  })
})
