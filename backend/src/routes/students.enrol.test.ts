import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { Hono } from 'hono'
import type { StaffAccess } from '@kindergarten/types'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'
import { emptyPermissionMap } from '../lib/permissions'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import students from './students'

const CLASS_ID = '00000000-0000-0000-0000-0000000000c1'
const PLAN_REG = '00000000-0000-0000-0000-0000000000f1'
const PLAN_TUI = '00000000-0000-0000-0000-0000000000f2'
const INQUIRY_ID = '00000000-0000-0000-0000-0000000000e1'
const STUDENT_ID = '00000000-0000-0000-0000-0000000000a1'

/** The app with a signed-in user, and the role's grants when given */
function appWith(access?: StaffAccess) {
  const app = new Hono()
  app.use('*', async (c, next) => {
    c.set('user' as never, { id: 'user-1', email: 'admin@example.com' })
    if (access) c.set('staffAccess' as never, access)
    await next()
  })
  app.route('/api/students', students)
  return app
}

const studentsOnly = (): StaffAccess => {
  const permissions = emptyPermissionMap()
  permissions.students.create = true
  return { role: { id: 'r1', name: 'Teacher', key: 'teacher' }, is_superadmin: false, permissions }
}

const body = (over: Record<string, unknown> = {}) => ({
  child: { full_name: 'Aisyah binti Ahmad', date_of_birth: '2022-04-10', gender: 'female' },
  parent: {
    full_name: 'Siti Rahman',
    email: 'Siti@Example.com ',
    phone: '012-345 6789',
    relationship: 'guardian',
  },
  class_id: CLASS_ID,
  fees: [
    { fee_plan_id: PLAN_REG, due_date: '2026-12-13' },
    { fee_plan_id: PLAN_TUI, due_date: '2027-01-01' },
  ],
  inquiry_id: INQUIRY_ID,
  ...over,
})

const enrol = (payload: unknown, access?: StaffAccess) =>
  appWith(access).request('/api/students/enrol', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

/** Records every write (insert, upsert, update) by table */
async function spyWrites(run: () => Response | Promise<Response>) {
  const writes: { table: string; method: string; args: unknown[] }[] = []
  const originalFrom = mockSupabase.from
  mockSupabase.from = (table: string) => {
    const chain = originalFrom(table)
    for (const method of ['insert', 'upsert', 'update']) {
      const original = chain[method] as (...a: unknown[]) => unknown
      chain[method] = (...args: unknown[]) => {
        writes.push({ table, method, args })
        return original(...args)
      }
    }
    return chain
  }
  try {
    const res = await run()
    return { res, writes }
  } finally {
    mockSupabase.from = originalFrom
  }
}

beforeEach(() => {
  clearMockResponses()
  setMockResponse('classrooms', { data: { id: CLASS_ID, status: 'active' }, error: null })
  setMockResponse('inquiries', { data: { id: INQUIRY_ID, student_id: null }, error: null })
  setMockResponse('fee_plans', {
    data: [
      { id: PLAN_REG, name: 'Registration', type: 'registration', amount: '250.00' },
      { id: PLAN_TUI, name: 'Tuition', type: 'tuition', amount: 380 },
    ],
    error: null,
  })
  setMockResponse('students', {
    data: { id: STUDENT_ID, full_name: 'Aisyah binti Ahmad' },
    error: null,
  })
  setMockResponse('parents', { data: { id: 'parent-1', deleted_at: null }, error: null })
  setMockResponse('parent_students', { data: null, error: null })
  setMockResponse('fee_records', {
    data: [
      {
        id: 'fee-1',
        description: 'Registration',
        type: 'registration',
        amount_owed: 250,
        due_date: '2026-12-13',
      },
      {
        id: 'fee-2',
        description: 'Tuition',
        type: 'tuition',
        amount_owed: 380,
        due_date: '2027-01-01',
      },
    ],
    error: null,
  })
})

describe('POST /api/students/enrol: success', () => {
  test('saves the child in the class, links the parent, raises the fees, marks the enquiry', async () => {
    const { res, writes } = await spyWrites(() => enrol(body()))
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.student).toEqual({ id: STUDENT_ID, full_name: 'Aisyah binti Ahmad' })
    expect(json.parent_id).toBe('parent-1')
    expect(json.fees).toHaveLength(2)
    expect(json.problems).toEqual([])

    const student = writes.find((w) => w.table === 'students' && w.method === 'insert')
    expect(student?.args[0]).toMatchObject({
      full_name: 'Aisyah binti Ahmad',
      class_id: CLASS_ID,
      status: 'active',
      photo_url: null,
      created_by: 'user-1',
    })

    const link = writes.find((w) => w.table === 'parent_students' && w.method === 'upsert')
    expect(link?.args[0]).toMatchObject({
      parent_id: 'parent-1',
      student_id: STUDENT_ID,
      relationship: 'guardian',
    })

    const fees = writes.find((w) => w.table === 'fee_records' && w.method === 'insert')
    expect(fees?.args[0]).toEqual([
      expect.objectContaining({
        type: 'registration',
        amount_owed: 250,
        due_date: '2026-12-13',
        status: 'unpaid',
      }),
      expect.objectContaining({
        type: 'tuition',
        amount_owed: 380,
        due_date: '2027-01-01',
        created_by: 'user-1',
      }),
    ])

    const inquiry = writes.find((w) => w.table === 'inquiries' && w.method === 'update')
    expect(inquiry?.args[0]).toMatchObject({ status: 'enrolled', student_id: STUDENT_ID })
  })

  test('without fees or an enquiry, only the child and the parent are written', async () => {
    const { res, writes } = await spyWrites(() => enrol(body({ fees: [], inquiry_id: undefined })))
    expect(res.status).toBe(201)
    expect(writes.some((w) => w.table === 'fee_records')).toBe(false)
    expect(writes.some((w) => w.table === 'inquiries')).toBe(false)
  })

  test('a fee step that fails keeps the student and reports it', async () => {
    setMockResponse('fee_records', { data: null, error: { message: 'insert failed' } })
    const res = await enrol(body())
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.problems).toEqual(['fees'])
    expect(json.fees).toEqual([])
  })

  test('strips HTML from the names', async () => {
    const { writes } = await spyWrites(() =>
      enrol(
        body({
          child: { full_name: '<b>Aisyah</b>', date_of_birth: '2022-04-10', gender: 'female' },
        })
      )
    )
    const student = writes.find((w) => w.table === 'students' && w.method === 'insert')
    expect((student?.args[0] as { full_name: string }).full_name).toBe('Aisyah')
  })
})

describe('POST /api/students/enrol: refused before anything is written', () => {
  const expectNoWrites = async (run: () => Response | Promise<Response>, status: number) => {
    const { res, writes } = await spyWrites(run)
    expect(res.status).toBe(status)
    expect(writes).toEqual([])
    return res
  }

  test('fees need fees create, the enquiry needs inquiries edit', async () => {
    const res = await expectNoWrites(() => enrol(body(), studentsOnly()), 403)
    expect((await res.json()).error).toBe('You do not have permission to raise fees')
    await expectNoWrites(() => enrol(body({ fees: [] }), studentsOnly()), 403)
  })

  test('a role with students create alone can enrol without fees or an enquiry', async () => {
    const res = await enrol(body({ fees: [], inquiry_id: undefined }), studentsOnly())
    expect(res.status).toBe(201)
  })

  test('a class that is missing or closed', async () => {
    setMockResponse('classrooms', { data: null, error: null })
    expect((await (await expectNoWrites(() => enrol(body()), 400)).json()).error).toBe(
      'Class not found'
    )
    setMockResponse('classrooms', { data: { id: CLASS_ID, status: 'graduated' }, error: null })
    expect((await (await expectNoWrites(() => enrol(body()), 400)).json()).error).toBe(
      'That class is closed'
    )
  })

  test('an enquiry that is missing or already enrolled', async () => {
    setMockResponse('inquiries', { data: null, error: null })
    await expectNoWrites(() => enrol(body()), 404)
    setMockResponse('inquiries', { data: { id: INQUIRY_ID, student_id: 'someone' }, error: null })
    const res = await expectNoWrites(() => enrol(body()), 409)
    expect((await res.json()).student_id).toBe('someone')
  })

  test('a fee plan that is not found', async () => {
    setMockResponse('fee_plans', {
      data: [{ id: PLAN_REG, name: 'Registration', type: 'registration', amount: 250 }],
      error: null,
    })
    expect((await (await expectNoWrites(() => enrol(body()), 400)).json()).error).toBe(
      'Fee plan not found'
    )
  })

  test('bad input', async () => {
    const bad = [
      body({ child: { full_name: ' ', date_of_birth: '2022-04-10', gender: 'female' } }),
      body({ child: { full_name: 'A', date_of_birth: '10/04/2022', gender: 'female' } }),
      body({ parent: { full_name: 'S', email: 'not-an-email', phone: '1' } }),
      body({ class_id: 'rose' }),
      body({
        fees: [
          { fee_plan_id: PLAN_REG, due_date: '2026-12-13' },
          { fee_plan_id: PLAN_REG, due_date: '2027-01-01' },
        ],
      }),
      body({ inquiry_id: 'abc' }),
    ]
    for (const payload of bad) await expectNoWrites(() => enrol(payload), 400)
  })
})

describe('GET /api/students/enrol/parent', () => {
  const lookup = (email: string) =>
    appWith().request(`/api/students/enrol/parent?email=${encodeURIComponent(email)}`)

  test('a known parent with their live children', async () => {
    setMockResponse('parents', {
      data: {
        id: 'parent-1',
        full_name: 'Siti Rahman',
        phone: '012',
        parent_students: [
          { deleted_at: null, students: { full_name: 'Arjun', deleted_at: null } },
          { deleted_at: '2026-01-01', students: { full_name: 'Unlinked', deleted_at: null } },
          { deleted_at: null, students: { full_name: 'Removed', deleted_at: '2026-02-01' } },
        ],
      },
      error: null,
    })
    const json = await (await lookup('siti@example.com')).json()
    expect(json.parent).toEqual({
      id: 'parent-1',
      full_name: 'Siti Rahman',
      phone: '012',
      children: ['Arjun'],
    })
  })

  test('looks up the email lower-cased and live parents only', async () => {
    setMockResponse('parents', { data: null, error: null })
    const eqs: unknown[][] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      const original = chain.eq as (...a: unknown[]) => unknown
      chain.eq = (...args: unknown[]) => {
        eqs.push(args)
        return original(...args)
      }
      return chain
    }
    try {
      const json = await (await lookup('Siti@Example.COM')).json()
      expect(json.parent).toBeNull()
    } finally {
      mockSupabase.from = originalFrom
    }
    expect(eqs).toContainEqual(['email', 'siti@example.com'])
  })

  test('rejects a bad email; a read error is a generic 500', async () => {
    expect((await lookup('nope')).status).toBe(400)
    setMockResponse('parents', { data: null, error: { message: 'boom' } })
    const res = await lookup('siti@example.com')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to look up parent')
  })
})
