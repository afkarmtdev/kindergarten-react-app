// permissionMiddleware: loads the login's role from staff_accounts and refuses requests the
// role has no grant for. A tiny app puts a user on the context the way authMiddleware does.

import { describe, test, expect, beforeEach, mock } from 'bun:test'
import { Hono } from 'hono'
import type { User } from '@supabase/supabase-js'
import { mockSupabase, setMockResponse, clearMockResponses } from '../test-utils/mockSupabase'

mock.module('../db/supabase', () => ({ supabase: mockSupabase }))

import { permissionMiddleware } from './permission'
import { clearStaffAccessCache } from '../lib/staffAccess'

const app = new Hono()
app.use('/api/*', async (c, next) => {
  c.set('user', { id: 'user-1', email: 'cikgu@school.my' } as User)
  await next()
})
app.use('/api/*', permissionMiddleware)
app.get('/api/access/me', (c) => c.json(c.get('staffAccess')))
app.get('/api/fees', (c) => c.json({ ok: true }))
app.delete('/api/fees/:id', (c) => c.json({ ok: true }))
app.get('/api/students', (c) => c.json({ ok: true }))
app.get('/api/permissions/roles', (c) => c.json({ ok: true }))
app.get('/api/brand-new', (c) => c.json({ ok: true }))

const teacherRow = {
  role_id: 'r-teacher',
  roles: {
    id: 'r-teacher',
    key: 'teacher',
    name: 'Teacher',
    deleted_at: null,
    role_permissions: [
      { module: 'fees', can_view: true, can_create: false, can_edit: false, can_delete: false },
    ],
  },
}

const superRow = {
  role_id: 'r-super',
  roles: {
    id: 'r-super',
    key: 'superadmin',
    name: 'Superadmin',
    deleted_at: null,
    role_permissions: [],
  },
}

beforeEach(() => {
  clearMockResponses()
  clearStaffAccessCache()
})

describe('a role with grants', () => {
  beforeEach(() => setMockResponse('staff_accounts', { data: teacherRow, error: null }))

  test('passes a request it has the grant for', async () => {
    expect((await app.request('/api/fees')).status).toBe(200)
  })

  test('is refused one it lacks, with a generic 403', async () => {
    const res = await app.request('/api/fees/abc', { method: 'DELETE' })
    expect(res.status).toBe(403)
    expect((await res.json()).error).toBe('You do not have permission to do this')
  })

  test('reaches the shared lookups', async () => {
    expect((await app.request('/api/students')).status).toBe(200)
  })

  test('cannot open Permissions or an unmapped route', async () => {
    expect((await app.request('/api/permissions/roles')).status).toBe(403)
    expect((await app.request('/api/brand-new')).status).toBe(403)
  })

  test('access/me returns the role and grants', async () => {
    const json = await (await app.request('/api/access/me')).json()
    expect(json.role).toEqual({ id: 'r-teacher', name: 'Teacher', key: 'teacher' })
    expect(json.is_superadmin).toBe(false)
    expect(json.permissions.fees).toEqual({ view: true, create: false, edit: false, delete: false })
  })
})

describe('superadmin', () => {
  test('passes everything, including Permissions', async () => {
    setMockResponse('staff_accounts', { data: superRow, error: null })
    expect((await app.request('/api/permissions/roles')).status).toBe(200)
    expect((await app.request('/api/fees/abc', { method: 'DELETE' })).status).toBe(200)
    expect((await app.request('/api/brand-new')).status).toBe(200)
  })
})

describe('a login with no role', () => {
  test('only reaches access/me, which says so', async () => {
    setMockResponse('staff_accounts', { data: null, error: null })
    expect((await app.request('/api/students')).status).toBe(403)
    const json = await (await app.request('/api/access/me')).json()
    expect(json.role).toBeNull()
    expect(json.permissions.dashboard.view).toBe(false)
  })

  test('a deleted role counts as no role', async () => {
    setMockResponse('staff_accounts', {
      data: { ...teacherRow, roles: { ...teacherRow.roles, deleted_at: '2026-12-01' } },
      error: null,
    })
    expect((await app.request('/api/fees')).status).toBe(403)
  })
})

describe('lookup failure', () => {
  test('answers 500 rather than guessing', async () => {
    setMockResponse('staff_accounts', { data: null, error: { message: 'db down' } })
    const res = await app.request('/api/fees')
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Failed to check permissions')
  })
})

describe('cache', () => {
  test('keeps a login’s access until cleared', async () => {
    setMockResponse('staff_accounts', { data: teacherRow, error: null })
    expect((await app.request('/api/fees')).status).toBe(200)
    setMockResponse('staff_accounts', { data: null, error: null })
    expect((await app.request('/api/fees')).status).toBe(200)
    clearStaffAccessCache()
    expect((await app.request('/api/fees')).status).toBe(403)
  })
})
