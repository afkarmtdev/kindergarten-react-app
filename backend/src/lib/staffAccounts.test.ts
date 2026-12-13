import { describe, test, expect } from 'bun:test'
import { joinedOne, mergeStaffAccounts, pageStaffAccounts, staffStatus } from './staffAccounts'

const users = [
  {
    id: 'u1',
    email: 'aina@school.my',
    created_at: '2026-01-01T00:00:00Z',
    last_sign_in_at: '2026-12-01T08:00:00Z',
    user_metadata: { full_name: 'Meta Aina' },
  },
  { id: 'u2', email: 'bala@school.my', created_at: '2026-02-01T00:00:00Z', last_sign_in_at: null },
  { id: 'u3', email: 'chong@school.my', created_at: '2026-03-01T00:00:00Z', user_metadata: null },
  {
    id: 'u4',
    email: 'dina@school.my',
    created_at: '2026-04-01T00:00:00Z',
    last_sign_in_at: '2026-11-01',
  },
]

const rows = [
  {
    user_id: 'u1',
    full_name: 'Cikgu Aina',
    role_id: 'r-teacher',
    roles: { name: 'Teacher', deleted_at: null },
  },
  {
    user_id: 'u2',
    full_name: null,
    role_id: 'r-staff',
    roles: [{ name: 'Staff', deleted_at: null }],
  },
  {
    user_id: 'u4',
    full_name: 'Dina',
    role_id: 'r-gone',
    roles: { name: 'Old', deleted_at: '2026-10-01' },
  },
]

describe('staffStatus', () => {
  test('no role is no access; never signed in is invited; otherwise active', () => {
    expect(staffStatus(false, '2026-01-01')).toBe('no_access')
    expect(staffStatus(true, null)).toBe('invited')
    expect(staffStatus(true, '2026-01-01')).toBe('active')
  })
})

describe('joinedOne', () => {
  test('takes an object, the first of an array, or null', () => {
    expect(joinedOne({ a: 1 })).toEqual({ a: 1 })
    expect(joinedOne([{ a: 2 }])).toEqual({ a: 2 })
    expect(joinedOne([])).toBeNull()
    expect(joinedOne(null)).toBeNull()
  })
})

describe('mergeStaffAccounts', () => {
  const merged = mergeStaffAccounts(users, rows)

  test('uses the staff name, then the Auth metadata name', () => {
    expect(merged[0].full_name).toBe('Cikgu Aina')
    expect(mergeStaffAccounts([users[0]], [])[0].full_name).toBe('Meta Aina')
  })

  test('reads the role from either join shape', () => {
    expect(merged[0]).toMatchObject({
      role_id: 'r-teacher',
      role_name: 'Teacher',
      status: 'active',
    })
    expect(merged[1]).toMatchObject({ role_id: 'r-staff', role_name: 'Staff', status: 'invited' })
  })

  test('a login with no row, or a deleted role, has no access', () => {
    expect(merged[2]).toMatchObject({ role_id: null, role_name: null, status: 'no_access' })
    expect(merged[3]).toMatchObject({ role_id: null, role_name: null, status: 'no_access' })
  })
})

describe('pageStaffAccounts', () => {
  const all = mergeStaffAccounts(users, rows)

  test('sorts by name, falling back to email', () => {
    const { data } = pageStaffAccounts(all, { page: 1, limit: 10 })
    expect(data.map((a) => a.id)).toEqual(['u2', 'u3', 'u1', 'u4'])
  })

  test('searches name and email, case-insensitively', () => {
    expect(
      pageStaffAccounts(all, { page: 1, limit: 10, search: 'AINA' }).data.map((a) => a.id)
    ).toEqual(['u1'])
    expect(
      pageStaffAccounts(all, { page: 1, limit: 10, search: 'chong@' }).data.map((a) => a.id)
    ).toEqual(['u3'])
  })

  test('filters by role and status', () => {
    expect(pageStaffAccounts(all, { page: 1, limit: 10, role_id: 'r-staff' }).meta.total).toBe(1)
    expect(pageStaffAccounts(all, { page: 1, limit: 10, status: 'no_access' }).meta.total).toBe(2)
  })

  test('pages with the standard meta', () => {
    const result = pageStaffAccounts(all, { page: 2, limit: 3 })
    expect(result.data).toHaveLength(1)
    expect(result.meta).toEqual({ total: 4, page: 2, limit: 3, totalPages: 2 })
  })
})
