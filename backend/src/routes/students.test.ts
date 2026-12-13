import { describe, test, expect, beforeEach, mock } from 'bun:test'
import {
  mockSupabase,
  setMockResponse,
  setRpcMockResponse,
  clearMockResponses,
} from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import students from './students'

beforeEach(() => clearMockResponses())

// Path ids must be UUIDs (routes return 400 otherwise)
const SID = '00000000-0000-0000-0000-0000000000a1'
const MISSING_ID = '00000000-0000-0000-0000-0000000000ff'

// ── GET /count — Active student count ─────────────────────────────────────────

describe('GET /count — active student count', () => {
  test('returns count from RPC', async () => {
    setRpcMockResponse('dashboard_active_student_count', { data: 42, error: null })

    const res = await students.request('/count')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.count).toBe(42)
  })

  test('returns 500 on RPC error', async () => {
    setRpcMockResponse('dashboard_active_student_count', {
      data: null,
      error: { message: 'RPC failed' },
    })

    const res = await students.request('/count')
    expect(res.status).toBe(500)
  })

  test('returns 0 when RPC returns zero students', async () => {
    setRpcMockResponse('dashboard_active_student_count', { data: 0, error: null })

    const res = await students.request('/count')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.count).toBe(0)
  })

  test('returns 0 when RPC returns null data', async () => {
    setRpcMockResponse('dashboard_active_student_count', { data: null, error: null })

    const res = await students.request('/count')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.count).toBe(0)
  })
})

// ── GET / — List students ────────────────────────────────────────────────────

describe('GET / — list students', () => {
  test('returns paginated response with flattened parent', async () => {
    setMockResponse('students', {
      data: [
        {
          id: '1',
          full_name: 'Ali',
          classrooms: { name: 'Rose', academic_year: '2026' },
          parent_students: [{ parents: { full_name: 'Abu', email: 'abu@test.com', phone: '012' } }],
          gender: 'male',
        },
        {
          id: '2',
          full_name: 'Maya',
          classrooms: { name: 'Lily', academic_year: '2026' },
          parent_students: [],
          gender: 'female',
        },
      ],
      error: null,
      count: 2,
    })

    const res = await students.request('/?page=1&limit=12')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(2)
    expect(json.data[0].class_name).toBe('Rose (2026)')
    expect(json.data[0].parent).toEqual({ full_name: 'Abu', email: 'abu@test.com', phone: '012' })
    expect(json.data[1].parent).toBeNull()
    expect(json.meta).toEqual({ total: 2, page: 1, limit: 12, totalPages: 1 })
  })

  test('returns empty data when no students exist', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/')
    const json = await res.json()
    expect(json.data).toEqual([])
    expect(json.meta.total).toBe(0)
  })

  test('defaults to page 1, limit 12', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/')
    const json = await res.json()
    expect(json.meta.page).toBe(1)
    expect(json.meta.limit).toBe(12)
  })

  test('returns 500 on database error', async () => {
    setMockResponse('students', {
      data: null,
      error: { message: 'connection refused' },
    })

    const res = await students.request('/')
    expect(res.status).toBe(500)
  })
})

// ── Pagination behaviour ────────────────────────────────────────────────────

describe('GET / — pagination', () => {
  test('custom page and limit are reflected in meta', async () => {
    setMockResponse('students', { data: [], error: null, count: 50 })

    const res = await students.request('/?page=3&limit=10')
    const json = await res.json()
    expect(json.meta).toEqual({ total: 50, page: 3, limit: 10, totalPages: 5 })
  })

  test('totalPages rounds up (not down)', async () => {
    setMockResponse('students', { data: [], error: null, count: 25 })

    const res = await students.request('/?limit=10')
    const json = await res.json()
    expect(json.meta.totalPages).toBe(3) // 25/10 = 2.5 → ceil = 3
  })

  test('totalPages is 1 when count equals limit', async () => {
    setMockResponse('students', { data: [], error: null, count: 12 })

    const res = await students.request('/')
    const json = await res.json()
    expect(json.meta.totalPages).toBe(1) // 12/12 = 1
  })

  test('totalPages is 0 when count is 0', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/')
    const json = await res.json()
    expect(json.meta.totalPages).toBe(0) // 0/12 = 0
  })

  test('limit is clamped to max 100', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/?limit=999')
    expect(res.status).toBe(400) // Zod .max(100) rejects
  })

  test('rejects page < 1', async () => {
    const res = await students.request('/?page=0')
    expect(res.status).toBe(400) // Zod .min(1) rejects
  })

  test('rejects negative page', async () => {
    const res = await students.request('/?page=-1')
    expect(res.status).toBe(400)
  })

  test('rejects limit < 1', async () => {
    const res = await students.request('/?limit=0')
    expect(res.status).toBe(400)
  })

  test('page beyond total still returns empty data with correct meta', async () => {
    setMockResponse('students', { data: [], error: null, count: 5 })

    const res = await students.request('/?page=99&limit=12')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toEqual([])
    expect(json.meta).toEqual({ total: 5, page: 99, limit: 12, totalPages: 1 })
  })

  test('count null is treated as 0', async () => {
    setMockResponse('students', { data: [], error: null })

    const res = await students.request('/')
    const json = await res.json()
    expect(json.meta.total).toBe(0)
    expect(json.meta.totalPages).toBe(0)
  })
})

// ── GET / — Filter params ────────────────────────────────────────────────────

describe('GET / — filter params', () => {
  test('empty string class_id is treated as no filter (200, not 400)', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/?class_id=')
    expect(res.status).toBe(200)
  })

  test('valid UUID class_id is accepted', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/?class_id=00000000-0000-0000-0000-000000000001')
    expect(res.status).toBe(200)
  })

  test('invalid non-empty class_id is rejected (400)', async () => {
    const res = await students.request('/?class_id=not-a-uuid')
    expect(res.status).toBe(400)
  })

  test('empty string gender is treated as no filter (200, not 400)', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })

    const res = await students.request('/?gender=')
    expect(res.status).toBe(200)
  })
})

// ── GET /?birthday_today=true — Birthday filter ──────────────────────────────

describe('GET /?birthday_today=true — birthday filter', () => {
  test('returns students with birthdays today via RPC', async () => {
    setRpcMockResponse('dashboard_birthdays_today', {
      data: [
        {
          id: 's1',
          full_name: 'Birthday Kid',
          photo_url: null,
          class_name: 'Mawar',
          date_of_birth: '2020-03-20',
        },
      ],
      error: null,
    })
    setRpcMockResponse('dashboard_birthday_count', {
      data: 1,
      error: null,
    })

    const res = await students.request('/?birthday_today=true')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toHaveLength(1)
    expect(json.data[0].full_name).toBe('Birthday Kid')
    expect(json.meta.total).toBe(1)
  })

  test('returns empty when no birthdays today', async () => {
    setRpcMockResponse('dashboard_birthdays_today', { data: [], error: null })
    setRpcMockResponse('dashboard_birthday_count', { data: 0, error: null })

    const res = await students.request('/?birthday_today=true')
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.data).toEqual([])
    expect(json.meta.total).toBe(0)
  })

  test('returns 500 on RPC error', async () => {
    setRpcMockResponse('dashboard_birthdays_today', {
      data: null,
      error: { message: 'RPC failed' },
    })
    setRpcMockResponse('dashboard_birthday_count', { data: null, error: null })

    const res = await students.request('/?birthday_today=true')
    expect(res.status).toBe(500)
  })
})

// ── GET /:id — Single student ────────────────────────────────────────────────

describe('GET /:id — single student', () => {
  test('returns student with attendance and flattened parent', async () => {
    setMockResponse('students', {
      data: {
        id: '1',
        full_name: 'Ali',
        classrooms: { name: 'Rose', academic_year: '2026' },
        parent_students: [{ parents: { full_name: 'Abu', email: 'abu@test.com', phone: '012' } }],
        attendance: [{ date: '2025-03-01', status: 'present' }],
      },
      error: null,
    })

    const res = await students.request(`/${SID}`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.full_name).toBe('Ali')
    expect(json.class_name).toBe('Rose (2026)')
    expect(json.parent).toEqual({ full_name: 'Abu', email: 'abu@test.com', phone: '012' })
    expect(json.attendance).toHaveLength(1)
  })

  test('skips unlinked and deleted parents', async () => {
    setMockResponse('students', {
      data: {
        id: '1',
        full_name: 'Ali',
        parent_students: [
          {
            deleted_at: '2026-10-01T00:00:00Z',
            parents: { full_name: 'Unlinked', email: 'u@test.com', phone: '1', deleted_at: null },
          },
          {
            deleted_at: null,
            parents: {
              full_name: 'Deleted',
              email: 'd@test.com',
              phone: '2',
              deleted_at: '2026-10-01T00:00:00Z',
            },
          },
          {
            deleted_at: null,
            parents: { full_name: 'Siti', email: 'siti@test.com', phone: '013', deleted_at: null },
          },
        ],
      },
      error: null,
    })

    const res = await students.request(`/${SID}`)
    const json = await res.json()
    expect(json.parent).toEqual({ full_name: 'Siti', email: 'siti@test.com', phone: '013' })
  })

  test('returns parent null when the only parent was unlinked', async () => {
    setMockResponse('students', {
      data: {
        id: '1',
        full_name: 'Ali',
        parent_students: [
          {
            deleted_at: '2026-10-01T00:00:00Z',
            parents: { full_name: 'Abu', email: 'abu@test.com', phone: '012', deleted_at: null },
          },
        ],
      },
      error: null,
    })

    const res = await students.request(`/${SID}`)
    const json = await res.json()
    expect(json.parent).toBeNull()
  })

  test('returns 404 when not found', async () => {
    setMockResponse('students', {
      data: null,
      error: { message: 'Row not found' },
    })

    const res = await students.request(`/${MISSING_ID}`)
    expect(res.status).toBe(404)
  })
})

// ── POST / — Create student ─────────────────────────────────────────────────

describe('POST / — create student', () => {
  const validStudent = {
    full_name: 'Ali bin Abu',
    date_of_birth: '2019-05-10',
    gender: 'male' as const,
    class_id: '00000000-0000-0000-0000-000000000001',
    parent_name: 'Abu bin Ahmad',
    parent_email: 'abu@example.com',
    parent_phone: '0123456789',
  }

  test('creates and returns student with 201', async () => {
    setMockResponse('students', {
      data: { id: 'new-1', ...validStudent },
      error: null,
    })
    // Parent auto-link: existing parent found
    setMockResponse('parents', {
      data: { id: 'parent-1' },
      error: null,
    })
    setMockResponse('parent_students', { data: null, error: null })

    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validStudent),
    })

    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.full_name).toBe('Ali bin Abu')
    // The insert is read back before the link exists; the response still shows the parent
    expect(json.parent).toEqual({
      full_name: 'Abu bin Ahmad',
      email: 'abu@example.com',
      phone: '0123456789',
    })
  })

  test('rejects missing required fields', async () => {
    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: 'Ali' }),
    })

    expect(res.status).toBe(400)
  })

  test('rejects missing full_name specifically', async () => {
    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date_of_birth: '2019-05-10',
        gender: 'male',
        parent_name: 'Abu',
        parent_email: 'abu@example.com',
        parent_phone: '0123456789',
      }),
    })

    expect(res.status).toBe(400)
  })

  test('rejects invalid email', async () => {
    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validStudent, parent_email: 'not-an-email' }),
    })

    expect(res.status).toBe(400)
  })

  test('rejects invalid gender', async () => {
    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validStudent, gender: 'other' }),
    })

    expect(res.status).toBe(400)
  })

  test('returns a generic 500 without the database message', async () => {
    setMockResponse('students', {
      data: null,
      error: {
        message:
          'null value in column "parent_name" of relation "students" violates not-null constraint',
      },
    })

    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validStudent),
    })

    expect(res.status).toBe(500)
    const json = await res.json()
    expect(json.error).toBe('Failed to create student')
  })
})

// ── POST / — Parent auto-link ────────────────────────────────────────────────

describe('POST / — parent auto-link', () => {
  const validStudent = {
    full_name: 'Ali bin Abu',
    date_of_birth: '2019-05-10',
    gender: 'male' as const,
    parent_name: 'Abu bin Ahmad',
    parent_email: 'abu@example.com',
    parent_phone: '0123456789',
  }

  test('creates student even if parent auto-link fails', async () => {
    setMockResponse('students', {
      data: { id: 'new-1', ...validStudent },
      error: null,
    })
    // Parent lookup fails → auto-link silently fails, student still created
    setMockResponse('parents', { data: null, error: { message: 'DB error' } })

    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validStudent),
    })

    expect(res.status).toBe(201)
  })

  test('links to existing parent by email', async () => {
    setMockResponse('students', {
      data: { id: 'new-1', ...validStudent },
      error: null,
    })
    // Existing parent found by email
    setMockResponse('parents', { data: { id: 'existing-parent' }, error: null })
    setMockResponse('parent_students', { data: null, error: null })

    const res = await students.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validStudent),
    })

    expect(res.status).toBe(201)
  })

  test('restores a deleted parent without old portal access and re-activates the link', async () => {
    setMockResponse('students', { data: { id: 'new-1', ...validStudent }, error: null })
    setMockResponse('parents', {
      data: { id: 'existing-parent', deleted_at: '2026-10-01T00:00:00Z' },
      error: null,
    })
    setMockResponse('parent_students', { data: null, error: null })

    // Spy on what the route writes to parents and parent_students
    const writes: { table: string; method: string; args: unknown[] }[] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      for (const method of ['update', 'upsert']) {
        chain[method] = (...args: unknown[]) => {
          writes.push({ table, method, args })
          return chain
        }
      }
      return chain
    }

    try {
      const res = await students.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validStudent),
      })
      expect(res.status).toBe(201)
    } finally {
      mockSupabase.from = originalFrom
    }

    expect(writes).toEqual([
      {
        table: 'parents',
        method: 'update',
        args: [
          {
            full_name: 'Abu bin Ahmad',
            phone: '0123456789',
            deleted_at: null,
            deleted_by: null,
            access_code: null,
            portal_pin_hash: null,
          },
        ],
      },
      {
        table: 'parent_students',
        method: 'upsert',
        args: [
          {
            parent_id: 'existing-parent',
            student_id: 'new-1',
            deleted_at: null,
            deleted_by: null,
          },
          { onConflict: 'parent_id,student_id' },
        ],
      },
    ])
  })
})

// ── POST /bulk — Bulk import ─────────────────────────────────────────────────

describe('POST /bulk — bulk import', () => {
  test('imports valid rows and reports failures', async () => {
    setMockResponse('classrooms', {
      data: [{ id: '00000000-0000-0000-0000-000000000001', name: 'Rose' }],
      error: null,
    })
    setMockResponse('students', {
      data: [{ id: 'new-1' }],
      error: null,
    })
    setMockResponse('parents', { data: { id: 'parent-1' }, error: null })
    setMockResponse('parent_students', { data: null, error: null })

    const res = await students.request('/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        students: [
          {
            full_name: 'Ali',
            gender: 'male',
            class_name: 'Rose',
            parent_name: 'Abu',
            parent_email: 'abu@test.com',
            parent_phone: '012',
          },
          {
            full_name: '',
            gender: 'male',
            class_name: 'Rose',
            parent_name: 'Abu',
            parent_email: 'abu@test.com',
            parent_phone: '012',
          },
        ],
      }),
    })

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.imported).toBe(1)
    expect(json.failed).toHaveLength(1)
    expect(json.failed[0].reason).toContain('full_name')
  })

  test('reports an unknown class on its CSV row number', async () => {
    setMockResponse('classrooms', {
      data: [{ id: '00000000-0000-0000-0000-000000000001', name: 'Rose' }],
      error: null,
    })
    setMockResponse('students', { data: [{ id: 'new-1' }], error: null })
    setMockResponse('parents', { data: { id: 'parent-1' }, error: null })
    setMockResponse('parent_students', { data: null, error: null })

    const row = {
      gender: 'male',
      class_name: 'Rose',
      parent_name: 'Abu',
      parent_email: 'abu@test.com',
      parent_phone: '012',
    }
    const res = await students.request('/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        students: [
          { ...row, full_name: '' }, // CSV row 2: fails validation
          { ...row, full_name: 'Ali' }, // CSV row 3: imported
          { ...row, full_name: 'Siti', class_name: 'Lotus' }, // CSV row 4: unknown class
        ],
      }),
    })

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.imported).toBe(1)
    expect(json.failed).toEqual([
      { row: 2, reason: 'full_name is required' },
      { row: 4, reason: "class_name 'Lotus' not found in classrooms" },
    ])
  })

  test('returns error for empty students array', async () => {
    const res = await students.request('/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ students: [] }),
    })

    expect(res.status).toBe(400)
  })
})

// ── PUT /:id — Update student ────────────────────────────────────────────────

describe('PUT /:id — update student', () => {
  test('updates and returns student', async () => {
    setMockResponse('students', {
      data: { id: '1', full_name: 'Ali Updated', class_id: '00000000-0000-0000-0000-000000000002' },
      error: null,
    })

    const res = await students.request(`/${SID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: 'Ali Updated' }),
    })

    expect(res.status).toBe(200)
  })

  test('returns 500 when database update fails', async () => {
    setMockResponse('students', {
      data: null,
      error: { message: 'update failed — connection lost' },
    })

    const res = await students.request(`/${SID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: 'Ali Updated' }),
    })

    expect(res.status).toBe(500)
    const json = await res.json()
    expect(json.error).toBe('Failed to update student')
  })
})

// ── PUT /:id — Parent auto-link on update ────────────────────────────────────

describe('PUT /:id — parent auto-link on update', () => {
  test('syncs parent when all three parent fields provided', async () => {
    setMockResponse('students', {
      data: {
        id: '1',
        full_name: 'Ali',
        parent_name: 'Abu Updated',
        parent_email: 'abu@test.com',
        parent_phone: '012',
      },
      error: null,
    })
    setMockResponse('parents', { data: { id: 'parent-1' }, error: null })
    setMockResponse('parent_students', { data: null, error: null })

    const res = await students.request(`/${SID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent_name: 'Abu Updated',
        parent_email: 'abu@test.com',
        parent_phone: '012',
      }),
    })

    expect(res.status).toBe(200)
  })

  test('skips parent sync when only partial parent fields provided', async () => {
    setMockResponse('students', {
      data: { id: '1', full_name: 'Ali' },
      error: null,
    })

    const res = await students.request(`/${SID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: 'Ali Updated' }),
    })

    expect(res.status).toBe(200)
  })

  // Records update/upsert calls on parents + parent_students while `run` executes
  async function spyParentWrites(run: () => Response | Promise<Response>) {
    const writes: { table: string; method: string; args: unknown[] }[] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      if (table === 'parents' || table === 'parent_students') {
        for (const method of ['update', 'upsert']) {
          chain[method] = (...args: unknown[]) => {
            writes.push({ table, method, args })
            return chain
          }
        }
      }
      return chain
    }
    try {
      return { res: await run(), writes }
    } finally {
      mockSupabase.from = originalFrom
    }
  }

  const putParent = (email: string) =>
    students.request(`/${SID}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parent_name: 'Siti', parent_email: email, parent_phone: '013' }),
    })

  const shownParentLink = {
    created_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    parents: { id: 'parent-old', email: 'Old@Test.com', deleted_at: null },
  }

  test('a new email replaces the shown parent on this student and keeps its place', async () => {
    setMockResponse('students', {
      data: { id: '1', full_name: 'Ali', parent_students: [shownParentLink] },
      error: null,
    })
    setMockResponse('parents', { data: { id: 'parent-new', deleted_at: null }, error: null })

    const { res, writes } = await spyParentWrites(() => putParent('siti@test.com'))

    expect(res.status).toBe(200)
    expect(writes).toEqual([
      { table: 'parents', method: 'update', args: [{ full_name: 'Siti', phone: '013' }] },
      {
        table: 'parent_students',
        method: 'upsert',
        args: [
          {
            parent_id: 'parent-new',
            student_id: SID,
            deleted_at: null,
            deleted_by: null,
            created_at: '2026-01-01T00:00:00Z',
          },
          { onConflict: 'parent_id,student_id' },
        ],
      },
      {
        table: 'parent_students',
        method: 'update',
        args: [{ deleted_at: expect.any(String), deleted_by: null }],
      },
    ])
  })

  test('the same email (any case) keeps the parent and only updates its details', async () => {
    setMockResponse('students', {
      data: { id: '1', full_name: 'Ali', parent_students: [shownParentLink] },
      error: null,
    })
    setMockResponse('parents', { data: { id: 'parent-old', deleted_at: null }, error: null })

    const { res, writes } = await spyParentWrites(() => putParent('old@test.com'))

    expect(res.status).toBe(200)
    expect(writes.map((w) => `${w.table}.${w.method}`)).toEqual([
      'parents.update',
      'parent_students.upsert',
    ])
    expect(writes[1].args[0]).not.toHaveProperty('created_at')
  })

  const emaillessLink = {
    ...shownParentLink,
    parents: { id: 'parent-old', email: null, deleted_at: null },
  }

  test('an emailless shown parent gets the entered email instead of being replaced', async () => {
    setMockResponse('students', {
      data: { id: SID, full_name: 'Ali', parent_students: [emaillessLink] },
      error: null,
    })

    // parents: the email lookup finds nobody, then the fill-in update returns the shown parent
    const parentsSingles = [
      { data: null, error: { message: 'no rows', code: 'PGRST116' } },
      { data: { id: 'parent-old' }, error: null },
    ]
    const writes: { table: string; method: string; args: unknown[] }[] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      if (table === 'parents') {
        chain.single = () => Promise.resolve(parentsSingles.shift() ?? { data: null, error: null })
      }
      if (table === 'parents' || table === 'parent_students') {
        for (const method of ['insert', 'update', 'upsert']) {
          chain[method] = (...args: unknown[]) => {
            writes.push({ table, method, args })
            return chain
          }
        }
      }
      return chain
    }

    let res: Response
    try {
      res = await putParent('Siti@Test.com')
    } finally {
      mockSupabase.from = originalFrom
    }

    expect(res.status).toBe(200)
    // No new parent and no unlink: the same parent now has an email
    expect(writes.map((w) => `${w.table}.${w.method}`)).toEqual([
      'parents.update',
      'parent_students.upsert',
    ])
    expect(writes[0].args[0]).toEqual({ full_name: 'Siti', email: 'siti@test.com', phone: '013' })
  })

  test('an emailless shown parent is replaced when the email belongs to another parent', async () => {
    setMockResponse('students', {
      data: { id: SID, full_name: 'Ali', parent_students: [emaillessLink] },
      error: null,
    })
    setMockResponse('parents', { data: { id: 'parent-other', deleted_at: null }, error: null })

    const { res, writes } = await spyParentWrites(() => putParent('siti@test.com'))

    expect(res.status).toBe(200)
    expect(writes.map((w) => `${w.table}.${w.method}`)).toEqual([
      'parents.update',
      'parent_students.upsert',
      'parent_students.update', // the emailless parent is unlinked from this student
    ])
  })

  test('returns 404 and leaves parents alone when the student does not exist', async () => {
    setMockResponse('students', {
      data: null,
      error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' },
    })

    const { res, writes } = await spyParentWrites(() => putParent('siti@test.com'))

    expect(res.status).toBe(404)
    expect(writes).toEqual([])
  })
})

// ── DELETE /:id — Delete student ─────────────────────────────────────────────

describe('DELETE /:id — delete student', () => {
  test('returns success message', async () => {
    setMockResponse('students', { data: null, error: null })

    const res = await students.request(`/${SID}`, { method: 'DELETE' })
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.message).toBe('Student deleted')
  })

  test('returns 500 on database error', async () => {
    setMockResponse('students', {
      data: null,
      error: { message: 'foreign key violation' },
    })

    const res = await students.request(`/${SID}`, { method: 'DELETE' })
    expect(res.status).toBe(500)
  })

  test('returns 200 even when student was already soft-deleted (mock returns no error)', async () => {
    // The route uses .update(auditDelete(c)).eq('id', id).is('deleted_at', null)
    // When the student is already deleted, the WHERE clause matches no rows.
    // Supabase UPDATE with no matching rows returns { data: null, error: null, count: 0 }.
    // The route treats no-error as success — this verifies that behaviour.
    setMockResponse('students', { data: null, error: null, count: 0 })

    const res = await students.request(`/${MISSING_ID}`, { method: 'DELETE' })
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.message).toBe('Student deleted')
  })

  test('returns 500 on database error during soft-delete', async () => {
    setMockResponse('students', {
      data: null,
      error: { message: 'DB write failed' },
    })

    const res = await students.request(`/${MISSING_ID}`, { method: 'DELETE' })
    expect(res.status).toBe(500)

    const json = await res.json()
    expect(json.error).toBe('Failed to delete student')
  })
})

// ── GET /:id/timeline — Student timeline ─────────────────────────────────────

describe('GET /:id/timeline — student timeline', () => {
  function setTimelineMocks(
    overrides: Partial<Record<string, { data: unknown[]; error: null }>> = {}
  ) {
    setMockResponse('attendance', overrides.attendance ?? { data: [], error: null })
    setMockResponse('portfolio_entries', overrides.portfolio_entries ?? { data: [], error: null })
    setMockResponse('art_wall', overrides.art_wall ?? { data: [], error: null })
    setMockResponse('fee_records', overrides.fee_records ?? { data: [], error: null })
    setMockResponse('portfolio_reports', overrides.portfolio_reports ?? { data: [], error: null })
    setMockResponse('daily_reports', overrides.daily_reports ?? { data: [], error: null })
  }

  test('returns empty events when student has no activity', async () => {
    setTimelineMocks()

    const res = await students.request(`/${SID}/timeline`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.events).toEqual([])
    expect(json.has_more).toBe(false)
  })

  test('returns attendance events with capitalized status', async () => {
    setTimelineMocks({
      attendance: {
        data: [
          { date: '2026-03-10', status: 'present' },
          { date: '2026-03-09', status: 'absent' },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline?limit=20`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.events.length).toBe(2)
    expect(json.events[0].type).toBe('attendance')
    expect(json.events[0].title).toBe('Present')
    expect(json.events[0].date).toBe('2026-03-10')
    expect(json.events[1].title).toBe('Absent')
  })

  test('returns portfolio events with domain as title', async () => {
    setTimelineMocks({
      portfolio_entries: {
        data: [
          {
            id: 'p1',
            domain: 'social_emotional',
            observation: 'Plays well with others',
            entry_date: '2026-03-08',
          },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()

    expect(json.events.length).toBe(1)
    expect(json.events[0].type).toBe('portfolio')
    expect(json.events[0].title).toBe('Social emotional')
    expect(json.events[0].subtitle).toBe('Plays well with others')
  })

  test('returns artwork events', async () => {
    setTimelineMocks({
      art_wall: {
        data: [
          { id: 'a1', caption: 'My Family', artwork_date: '2026-03-07' },
          { id: 'a2', caption: '', artwork_date: '2026-03-06' },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()

    expect(json.events.length).toBe(2)
    expect(json.events[0].type).toBe('artwork')
    expect(json.events[0].title).toBe('My Family')
    expect(json.events[1].title).toBe('Artwork')
  })

  test('returns fee payment events with formatted amount', async () => {
    setTimelineMocks({
      fee_records: {
        data: [
          {
            id: 'f1',
            description: 'Tuition Feb',
            amount_paid: 150,
            paid_at: '2026-02-15T10:00:00Z',
          },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()

    expect(json.events.length).toBe(1)
    expect(json.events[0].type).toBe('fee_payment')
    expect(json.events[0].title).toBe('RM 150.00')
    expect(json.events[0].subtitle).toBe('Tuition Feb')
    expect(json.events[0].date).toBe('2026-02-15')
  })

  test('returns report card events', async () => {
    setTimelineMocks({
      portfolio_reports: {
        data: [{ term: 'Term 1 2026', generated_at: '2026-06-01T00:00:00Z' }],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()

    expect(json.events.length).toBe(1)
    expect(json.events[0].type).toBe('report_card')
    expect(json.events[0].title).toBe('Report Card: Term 1 2026')
  })

  test('returns daily report events with mood', async () => {
    setTimelineMocks({
      daily_reports: {
        data: [
          {
            id: 'd1',
            report_date: '2026-03-10',
            mood: 'happy',
            activity_note: 'Played with blocks',
          },
          { id: 'd2', report_date: '2026-03-09', mood: null, activity_note: null },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()

    expect(json.events.length).toBe(2)
    expect(json.events[0].type).toBe('daily_report')
    expect(json.events[0].title).toBe('Daily Report - happy')
    expect(json.events[0].subtitle).toBe('Played with blocks')
    expect(json.events[1].title).toBe('Daily Report')
    expect(json.events[1].subtitle).toBeUndefined()
  })

  test('merges and sorts events from multiple sources by date descending', async () => {
    setTimelineMocks({
      attendance: {
        data: [{ date: '2026-03-10', status: 'present' }],
        error: null,
      },
      portfolio_entries: {
        data: [
          { id: 'p1', domain: 'creative', observation: 'Drew a cat', entry_date: '2026-03-12' },
        ],
        error: null,
      },
      fee_records: {
        data: [
          { id: 'f1', description: 'Tuition', amount_paid: 100, paid_at: '2026-03-08T00:00:00Z' },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()

    expect(json.events.length).toBe(3)
    expect(json.events[0].date).toBe('2026-03-12')
    expect(json.events[0].type).toBe('portfolio')
    expect(json.events[1].date).toBe('2026-03-10')
    expect(json.events[1].type).toBe('attendance')
    expect(json.events[2].date).toBe('2026-03-08')
    expect(json.events[2].type).toBe('fee_payment')
  })

  test('respects limit parameter', async () => {
    setTimelineMocks({
      attendance: {
        data: [
          { date: '2026-03-10', status: 'present' },
          { date: '2026-03-09', status: 'absent' },
          { date: '2026-03-08', status: 'late' },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline?limit=2`)
    const json = await res.json()

    expect(json.events.length).toBe(2)
    expect(json.has_more).toBe(true)
    expect(json.next_cursor).toBe('2026-03-09|1') // one event of 03-09 shown so far
  })

  test('has_more is false when all events fit in one page', async () => {
    setTimelineMocks({
      attendance: {
        data: [{ date: '2026-03-10', status: 'present' }],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline?limit=20`)
    const json = await res.json()

    expect(json.events.length).toBe(1)
    expect(json.has_more).toBe(false)
  })

  test('rejects limit above 50', async () => {
    const res = await students.request(`/${SID}/timeline?limit=51`)
    expect(res.status).toBe(400)
  })

  test('rejects limit below 1', async () => {
    const res = await students.request(`/${SID}/timeline?limit=0`)
    expect(res.status).toBe(400)
  })

  test('accepts before cursor parameter', async () => {
    setTimelineMocks({
      attendance: {
        data: [{ date: '2026-02-28', status: 'present' }],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline?before=2026-03-01`)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json.events.length).toBe(1)
    expect(json.events[0].date).toBe('2026-02-28')
  })

  test('a "date|n" cursor returns the rest of that day instead of skipping it', async () => {
    setTimelineMocks({
      attendance: { data: [{ date: '2026-03-09', status: 'present' }], error: null },
      daily_reports: {
        data: [{ id: 'd1', report_date: '2026-03-09', mood: 'happy', activity_note: null }],
        error: null,
      },
    })

    // Page 1 ended after the 03-09 attendance event; the daily report on 03-09 is still due
    const res = await students.request(`/${SID}/timeline?before=2026-03-09|1`)
    const json = await res.json()
    expect(json.events.map((e: { type: string }) => e.type)).toEqual(['daily_report'])
  })

  test('an artwork without artwork_date is placed on its upload day', async () => {
    setTimelineMocks({
      art_wall: {
        data: [
          { id: 'a1', caption: 'Rainbow', artwork_date: null, created_at: '2026-03-05T08:00:00Z' },
        ],
        error: null,
      },
    })

    const res = await students.request(`/${SID}/timeline`)
    const json = await res.json()
    expect(json.events).toEqual([
      { type: 'artwork', date: '2026-03-05', title: 'Rainbow', subtitle: undefined },
    ])
  })

  test('rejects a malformed cursor', async () => {
    const res = await students.request(`/${SID}/timeline?before=yesterday`)
    expect(res.status).toBe(400)
  })
})

// ── Path id validation ───────────────────────────────────────────────────────

describe('malformed :id', () => {
  test.each([
    ['GET', '/not-a-uuid'],
    ['GET', '/not-a-uuid/timeline'],
    ['PUT', '/not-a-uuid'],
    ['DELETE', '/not-a-uuid'],
  ])('%s %s returns 400 without touching the database', async (method, path) => {
    const res = await students.request(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'PUT' ? JSON.stringify({ full_name: 'Ali' }) : undefined,
    })
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('Invalid ID')
  })
})

// ── Sorting ──────────────────────────────────────────────────────────────────

describe('GET / — sorting', () => {
  // Records every .order() call the list query makes
  async function orderCallsFor(path: string) {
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
      const res = await students.request(path)
      return { res, orders }
    } finally {
      mockSupabase.from = originalFrom
    }
  }

  test('defaults to full_name ascending with an id tie-break', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })
    const { res, orders } = await orderCallsFor('/')
    expect(res.status).toBe(200)
    expect(orders).toEqual([
      ['full_name', { ascending: true }],
      ['id', { ascending: true }],
    ])
  })

  test('sorts by a whitelisted column in the requested order', async () => {
    setMockResponse('students', { data: [], error: null, count: 0 })
    const { res, orders } = await orderCallsFor('/?sort=date_of_birth&order=desc')
    expect(res.status).toBe(200)
    expect(orders).toEqual([
      ['date_of_birth', { ascending: false }],
      ['id', { ascending: true }],
    ])
  })

  test('rejects a column that is not whitelisted', async () => {
    const res = await students.request('/?sort=portal_pin_hash')
    expect(res.status).toBe(400)
  })
})

// ── Bulk actions ─────────────────────────────────────────────────────────────

describe('POST /bulk-delete and /bulk-status', () => {
  const ID2 = '00000000-0000-0000-0000-0000000000a2'
  const post = (path: string, body: unknown) =>
    students.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

  test('bulk-delete soft deletes and returns how many rows changed', async () => {
    const writes: unknown[][] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      chain.update = (...args: unknown[]) => {
        writes.push(args)
        return chain
      }
      return chain
    }
    setMockResponse('students', { data: [{ id: SID }, { id: ID2 }], error: null })
    try {
      const res = await post('/bulk-delete', { ids: [SID, ID2] })
      expect(res.status).toBe(200)
      expect((await res.json()).updated).toBe(2)
    } finally {
      mockSupabase.from = originalFrom
    }
    const payload = writes[0][0] as Record<string, unknown>
    expect(typeof payload.deleted_at).toBe('string')
  })

  test('bulk-status sets the status and returns how many rows changed', async () => {
    const writes: unknown[][] = []
    const originalFrom = mockSupabase.from
    mockSupabase.from = (table: string) => {
      const chain = originalFrom(table)
      chain.update = (...args: unknown[]) => {
        writes.push(args)
        return chain
      }
      return chain
    }
    setMockResponse('students', { data: [{ id: SID }], error: null })
    try {
      const res = await post('/bulk-status', { ids: [SID], status: 'graduated' })
      expect(res.status).toBe(200)
      expect((await res.json()).updated).toBe(1)
    } finally {
      mockSupabase.from = originalFrom
    }
    expect((writes[0][0] as Record<string, unknown>).status).toBe('graduated')
  })

  test.each([
    ['/bulk-delete', { ids: [] }],
    ['/bulk-delete', { ids: ['not-a-uuid'] }],
    ['/bulk-status', { ids: [SID] }],
    ['/bulk-status', { ids: [SID], status: 'expelled' }],
  ])('%s rejects %j with 400', async (path, body) => {
    const res = await post(path, body)
    expect(res.status).toBe(400)
  })

  test('returns a generic 500 when the update fails', async () => {
    setMockResponse('students', { data: null, error: { message: 'boom' } })
    const res = await post('/bulk-delete', { ids: [SID] })
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to delete students')
  })
})

// ── GET /:id/enrolments — class batch history ────────────────────────────────

describe('GET /:id/enrolments — class batch history', () => {
  test('flattens the batch onto each row', async () => {
    setMockResponse('student_enrolments', {
      data: [
        {
          id: 'e2',
          class_id: 'c2',
          started_on: '2027-01-04',
          ended_on: null,
          outcome: null,
          classrooms: { name: 'Lily', academic_year: '2027', level: 5 },
        },
        {
          id: 'e1',
          class_id: 'c1',
          started_on: '2026-01-05',
          ended_on: '2027-01-04',
          outcome: 'promoted',
          classrooms: [{ name: 'Rose', academic_year: '2026', level: 4 }],
        },
      ],
      error: null,
    })

    const res = await students.request(`/${SID}/enrolments`)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.data).toEqual([
      {
        id: 'e2',
        class_id: 'c2',
        started_on: '2027-01-04',
        ended_on: null,
        outcome: null,
        class_name: 'Lily',
        academic_year: '2027',
        level: 5,
      },
      {
        id: 'e1',
        class_id: 'c1',
        started_on: '2026-01-05',
        ended_on: '2027-01-04',
        outcome: 'promoted',
        class_name: 'Rose',
        academic_year: '2026',
        level: 4,
      },
    ])
  })

  test('400 for an id that is not a UUID', async () => {
    const res = await students.request('/not-a-uuid/enrolments')
    expect(res.status).toBe(400)
  })

  test('generic 500 when the query fails', async () => {
    setMockResponse('student_enrolments', { data: null, error: { message: 'secret detail' } })
    const res = await students.request(`/${SID}/enrolments`)
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch enrolments')
  })
})
