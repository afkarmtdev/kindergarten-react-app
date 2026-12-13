import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { Hono } from 'hono'
import type { User } from '@supabase/supabase-js'
import {
  mockSupabase,
  setMockResponse,
  setAuthAdminResponse,
  clearMockResponses,
} from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import permissions from './permissions'

const ME = '00000000-0000-4000-8000-000000000001'
const OTHER = '00000000-0000-4000-8000-000000000002'
const ROLE = '00000000-0000-4000-8000-0000000000aa'

const app = new Hono()
app.use('*', async (c, next) => {
  c.set('user', { id: ME, email: 'boss@school.my' } as User)
  await next()
})
app.route('/api/permissions', permissions)

const json = (method: string, body: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

beforeEach(() => clearMockResponses())

// ── Roles ─────────────────────────────────────────────────────────────────────

describe('GET /roles', () => {
  test('returns roles with full grants for superadmin and staff counts', async () => {
    setMockResponse('roles', {
      data: [
        { id: 'r0', key: 'superadmin', name: 'Superadmin', is_system: true, role_permissions: [] },
        {
          id: 'r1',
          key: null,
          name: 'Finance clerk',
          is_system: false,
          role_permissions: [
            {
              module: 'fees',
              can_view: true,
              can_create: true,
              can_edit: false,
              can_delete: false,
            },
          ],
        },
      ],
      error: null,
    })
    setMockResponse('staff_accounts', {
      data: [{ role_id: 'r1' }, { role_id: 'r1' }, { role_id: 'r0' }, { role_id: null }],
      error: null,
    })

    const res = await app.request('/api/permissions/roles')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.meta.total).toBe(2)
    expect(body.data[0].permissions.fees.delete).toBe(true)
    expect(body.data[0].staff_count).toBe(1)
    expect(body.data[1].permissions.fees).toEqual({
      view: true,
      create: true,
      edit: false,
      delete: false,
    })
    expect(body.data[1].staff_count).toBe(2)
    expect(body.data[1].role_permissions).toBeUndefined()
  })

  test('500 with a generic message on a database error', async () => {
    setMockResponse('roles', { data: null, error: { message: 'relation missing' } })
    const res = await app.request('/api/permissions/roles')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch roles')
  })
})

describe('GET /roles/:id', () => {
  test('400 on a bad id, 404 when missing', async () => {
    expect((await app.request('/api/permissions/roles/nope')).status).toBe(400)
    setMockResponse('roles', { data: null, error: null })
    expect((await app.request(`/api/permissions/roles/${ROLE}`)).status).toBe(404)
  })
})

describe('POST /roles', () => {
  test('creates a custom role', async () => {
    setMockResponse('roles', { data: { id: ROLE }, error: null })
    const res = await app.request(
      '/api/permissions/roles',
      json('POST', { name: 'Finance clerk', permissions: { fees: { view: true } } })
    )
    expect(res.status).toBe(201)
    expect((await res.json()).id).toBe(ROLE)
  })

  test('400 without a name', async () => {
    expect((await app.request('/api/permissions/roles', json('POST', { name: ' ' }))).status).toBe(
      400
    )
  })

  test('409 when the name is taken', async () => {
    setMockResponse('roles', { data: null, error: { message: 'dup', code: '23505' } })
    const res = await app.request('/api/permissions/roles', json('POST', { name: 'Teacher' }))
    expect(res.status).toBe(409)
  })

  test('500 when the grants fail to save', async () => {
    setMockResponse('roles', { data: { id: ROLE }, error: null })
    setMockResponse('role_permissions', { data: null, error: { message: 'boom' } })
    const res = await app.request('/api/permissions/roles', json('POST', { name: 'Cook' }))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to create role')
  })
})

describe('PUT /roles/:id', () => {
  test('updates a custom role', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: null, is_system: false }, error: null })
    const res = await app.request(
      `/api/permissions/roles/${ROLE}`,
      json('PUT', { name: 'Cook', permissions: { daily_reports: { edit: true } } })
    )
    expect(res.status).toBe(200)
  })

  test('refuses to change Superadmin', async () => {
    setMockResponse('roles', {
      data: { id: ROLE, key: 'superadmin', is_system: true },
      error: null,
    })
    const res = await app.request(
      `/api/permissions/roles/${ROLE}`,
      json('PUT', { description: 'x' })
    )
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Superadmin always has full access')
  })

  test('404 for a missing role', async () => {
    setMockResponse('roles', { data: null, error: null })
    expect(
      (await app.request(`/api/permissions/roles/${ROLE}`, json('PUT', { name: 'x' }))).status
    ).toBe(404)
  })
})

describe('DELETE /roles/:id', () => {
  test('deletes an unused custom role', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: null, is_system: false }, error: null })
    setMockResponse('staff_accounts', { data: null, error: null, count: 0 })
    const res = await app.request(`/api/permissions/roles/${ROLE}`, { method: 'DELETE' })
    expect(res.status).toBe(200)
    expect((await res.json()).message).toBe('Role deleted')
  })

  test('400 for a built-in role', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: 'teacher', is_system: true }, error: null })
    expect((await app.request(`/api/permissions/roles/${ROLE}`, { method: 'DELETE' })).status).toBe(
      400
    )
  })

  test('409 while staff are on it', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: null, is_system: false }, error: null })
    setMockResponse('staff_accounts', { data: null, error: null, count: 2 })
    const res = await app.request(`/api/permissions/roles/${ROLE}`, { method: 'DELETE' })
    expect(res.status).toBe(409)
  })
})

// ── Staff ─────────────────────────────────────────────────────────────────────

const authUser = (id: string, email: string, last?: string) => ({
  id,
  email,
  created_at: '2026-01-01T00:00:00Z',
  last_sign_in_at: last ?? null,
})

describe('GET /staff', () => {
  test('merges Auth logins with their roles', async () => {
    setAuthAdminResponse('listUsers', {
      data: {
        users: [authUser(ME, 'boss@school.my', '2026-12-01'), authUser(OTHER, 'new@school.my')],
      },
      error: null,
    })
    setMockResponse('staff_accounts', {
      data: [
        {
          user_id: ME,
          full_name: 'Boss',
          role_id: ROLE,
          roles: { name: 'Superadmin', deleted_at: null },
        },
      ],
      error: null,
    })
    const res = await app.request('/api/permissions/staff')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.meta).toEqual({ total: 2, page: 1, limit: 20, totalPages: 1 })
    expect(body.data.map((a: { status: string }) => a.status)).toEqual(['active', 'no_access'])
  })

  test('500 when Auth cannot be listed', async () => {
    setAuthAdminResponse('listUsers', { data: { users: [] }, error: { message: 'nope' } })
    const res = await app.request('/api/permissions/staff')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to fetch staff')
  })

  test('400 on a bad status filter', async () => {
    expect((await app.request('/api/permissions/staff?status=boss')).status).toBe(400)
  })
})

describe('POST /staff/invite', () => {
  const body = { email: ' New@School.my ', full_name: 'Cikgu Baru', role_id: ROLE }

  test('returns the new login id and its set-password link', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: 'teacher', is_system: true }, error: null })
    setAuthAdminResponse('generateLink', {
      data: {
        user: { id: OTHER },
        properties: { action_link: 'https://x.supabase.co/verify?t=1' },
      },
      error: null,
    })
    const res = await app.request('/api/permissions/staff/invite', json('POST', body))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: OTHER, link: 'https://x.supabase.co/verify?t=1' })
  })

  test('409 when the email already has a login', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: 'teacher', is_system: true }, error: null })
    setAuthAdminResponse('generateLink', {
      data: null,
      error: { message: 'exists', code: 'email_exists' },
    })
    expect((await app.request('/api/permissions/staff/invite', json('POST', body))).status).toBe(
      409
    )
  })

  test('400 when the role does not exist', async () => {
    setMockResponse('roles', { data: null, error: null })
    expect((await app.request('/api/permissions/staff/invite', json('POST', body))).status).toBe(
      400
    )
  })

  test('400 on a bad email', async () => {
    const res = await app.request(
      '/api/permissions/staff/invite',
      json('POST', { ...body, email: 'x' })
    )
    expect(res.status).toBe(400)
  })
})

describe('PUT /staff/:id', () => {
  test('changes another login’s role', async () => {
    setMockResponse('roles', { data: { id: ROLE, key: 'staff', is_system: true }, error: null })
    setAuthAdminResponse('getUserById', { data: { user: authUser(OTHER, 'a@b.my') }, error: null })
    setMockResponse('staff_accounts', { data: { user_id: OTHER }, error: null })
    const res = await app.request(`/api/permissions/staff/${OTHER}`, json('PUT', { role_id: ROLE }))
    expect(res.status).toBe(200)
  })

  test('null role removes access', async () => {
    setAuthAdminResponse('getUserById', { data: { user: authUser(OTHER, 'a@b.my') }, error: null })
    setMockResponse('staff_accounts', { data: null, error: null })
    const res = await app.request(`/api/permissions/staff/${OTHER}`, json('PUT', { role_id: null }))
    expect(res.status).toBe(200)
  })

  test('nobody changes their own role', async () => {
    const res = await app.request(`/api/permissions/staff/${ME}`, json('PUT', { role_id: ROLE }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('You cannot change your own role')
  })

  test('but can rename themselves', async () => {
    setAuthAdminResponse('getUserById', {
      data: { user: authUser(ME, 'boss@school.my') },
      error: null,
    })
    setMockResponse('staff_accounts', { data: { user_id: ME }, error: null })
    const res = await app.request(
      `/api/permissions/staff/${ME}`,
      json('PUT', { full_name: 'The Boss' })
    )
    expect(res.status).toBe(200)
  })

  test('404 for an unknown login', async () => {
    setAuthAdminResponse('getUserById', { data: { user: null }, error: null })
    const res = await app.request(
      `/api/permissions/staff/${OTHER}`,
      json('PUT', { full_name: 'x' })
    )
    expect(res.status).toBe(404)
  })
})

describe('POST /staff/:id/link', () => {
  test('returns a fresh link', async () => {
    setAuthAdminResponse('getUserById', { data: { user: authUser(OTHER, 'a@b.my') }, error: null })
    setAuthAdminResponse('generateLink', {
      data: { user: { id: OTHER }, properties: { action_link: 'https://x/verify?t=2' } },
      error: null,
    })
    const res = await app.request(`/api/permissions/staff/${OTHER}/link`, { method: 'POST' })
    expect(res.status).toBe(200)
    expect((await res.json()).link).toBe('https://x/verify?t=2')
  })

  test('404 for an unknown login', async () => {
    const res = await app.request(`/api/permissions/staff/${OTHER}/link`, { method: 'POST' })
    expect(res.status).toBe(404)
  })
})
