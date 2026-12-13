import type { StaffAccess, SystemRoleKey } from '@kindergarten/types'
import { supabase } from '../db/supabase'
import { logger } from './logger'
import {
  emptyPermissionMap,
  fullPermissionMap,
  rowsToPermissionMap,
  type PermissionRow,
} from './permissions'
import { joinedOne } from './staffAccounts'

/**
 * Role and grants per login, cached briefly so the permission check is not a database
 * round trip on every request. Writes on the Permissions page call clearStaffAccessCache(),
 * so a change applies on the next request; other server instances catch up within TTL_MS.
 */
const TTL_MS = 30_000
const cache = new Map<string, { access: StaffAccess; expiresAt: number }>()

export const NO_ACCESS: StaffAccess = {
  role: null,
  is_superadmin: false,
  permissions: emptyPermissionMap(),
}

interface RoleWithGrants {
  id: string
  key: SystemRoleKey | null
  name: string
  deleted_at: string | null
  role_permissions: PermissionRow[] | null
}

interface StaffRow {
  role_id: string | null
  /** A many-to-one join: one object, though supabase-js types it as an array. */
  roles: RoleWithGrants | RoleWithGrants[] | null
}

export function toStaffAccess(row: StaffRow | null): StaffAccess {
  const role = joinedOne(row?.roles)
  if (!role || role.deleted_at) return NO_ACCESS
  const isSuperadmin = role.key === 'superadmin'
  return {
    role: { id: role.id, name: role.name, key: role.key },
    is_superadmin: isSuperadmin,
    permissions: isSuperadmin ? fullPermissionMap() : rowsToPermissionMap(role.role_permissions),
  }
}

/** Throws when the lookup fails, so the caller can answer 500 instead of locking someone out. */
export async function loadStaffAccess(userId: string): Promise<StaffAccess> {
  const hit = cache.get(userId)
  if (hit && hit.expiresAt > Date.now()) return hit.access

  const { data, error } = await supabase
    .from('staff_accounts')
    .select(
      'role_id, roles(id, key, name, deleted_at, role_permissions(module, can_view, can_create, can_edit, can_delete))'
    )
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    logger.error({ error: error.message }, 'Failed to load staff access')
    throw new Error('Failed to load staff access')
  }

  const access = toStaffAccess(data)
  cache.set(userId, { access, expiresAt: Date.now() + TTL_MS })
  return access
}

export function clearStaffAccessCache() {
  cache.clear()
}
