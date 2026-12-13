import type { StaffAccount, StaffStatus } from '@kindergarten/types'

/** The fields of a Supabase Auth user this module reads. */
export interface AuthUserLike {
  id: string
  email?: string | null
  created_at: string
  last_sign_in_at?: string | null
  user_metadata?: { full_name?: unknown } | null
}

type RoleRef = { name: string; deleted_at: string | null }

export interface StaffRowLike {
  user_id: string
  full_name: string | null
  role_id: string | null
  /** A many-to-one join: one object, though supabase-js types it as an array. */
  roles: RoleRef | RoleRef[] | null
}

/** A to-one join as one value, whichever shape it arrives in. */
export function joinedOne<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

export function staffStatus(
  hasRole: boolean,
  lastSignInAt: string | null | undefined
): StaffStatus {
  if (!hasRole) return 'no_access'
  return lastSignInAt ? 'active' : 'invited'
}

/** One list row per Auth login; a login with no staff_accounts row has no access. */
export function mergeStaffAccounts(users: AuthUserLike[], rows: StaffRowLike[]): StaffAccount[] {
  const byUser = new Map(rows.map((r) => [r.user_id, r]))
  return users.map((u) => {
    const row = byUser.get(u.id)
    const joined = joinedOne(row?.roles)
    const role = joined && !joined.deleted_at ? joined : null
    const metaName =
      typeof u.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : null
    return {
      id: u.id,
      email: u.email ?? '',
      full_name: row?.full_name || metaName || null,
      role_id: role ? (row?.role_id ?? null) : null,
      role_name: role?.name ?? null,
      status: staffStatus(!!role, u.last_sign_in_at),
      last_sign_in_at: u.last_sign_in_at ?? null,
      created_at: u.created_at,
    }
  })
}

export interface StaffListFilters {
  search?: string
  role_id?: string
  status?: StaffStatus
  page: number
  limit: number
}

/** Filter, sort by name (then email) and page the merged list in memory: a school has few logins. */
export function pageStaffAccounts(all: StaffAccount[], f: StaffListFilters) {
  const q = f.search?.trim().toLowerCase()
  const filtered = all
    .filter(
      (a) =>
        !q || a.email.toLowerCase().includes(q) || (a.full_name ?? '').toLowerCase().includes(q)
    )
    .filter((a) => !f.role_id || a.role_id === f.role_id)
    .filter((a) => !f.status || a.status === f.status)
    .sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email))
  const total = filtered.length
  const from = (f.page - 1) * f.limit
  return {
    data: filtered.slice(from, from + f.limit),
    meta: { total, page: f.page, limit: f.limit, totalPages: Math.ceil(total / f.limit) },
  }
}
