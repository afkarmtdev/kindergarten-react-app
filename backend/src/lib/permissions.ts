import {
  MODULE_ACTIONS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type ModuleGrant,
  type PermissionAction,
  type PermissionMap,
  type PermissionModule,
} from '@kindergarten/types'

/** One row of role_permissions as Supabase returns it. */
export interface PermissionRow {
  module: string
  can_view: boolean
  can_create: boolean
  can_edit: boolean
  can_delete: boolean
}

const NO_GRANT: ModuleGrant = { view: false, create: false, edit: false, delete: false }

export function isPermissionModule(value: string): value is PermissionModule {
  return (PERMISSION_MODULES as readonly string[]).includes(value)
}

/** Every module, every action off. */
export function emptyPermissionMap(): PermissionMap {
  const map = {} as PermissionMap
  for (const m of PERMISSION_MODULES) map[m] = { ...NO_GRANT }
  return map
}

/** Every action that applies to each module on (what a superadmin gets). */
export function fullPermissionMap(): PermissionMap {
  const map = emptyPermissionMap()
  for (const m of PERMISSION_MODULES) {
    for (const a of MODULE_ACTIONS[m]) map[m][a] = true
  }
  return map
}

/**
 * Clean a grid sent by the Permissions page: unknown modules are dropped, actions that do
 * not apply to a module are forced off, and any create / edit / delete turns view on
 * (you cannot change what you cannot see).
 */
export function normalisePermissionMap(input: unknown): PermissionMap {
  const map = emptyPermissionMap()
  if (!input || typeof input !== 'object') return map
  for (const [module, grant] of Object.entries(input as Record<string, unknown>)) {
    if (!isPermissionModule(module) || !grant || typeof grant !== 'object') continue
    const g = grant as Record<string, unknown>
    for (const a of MODULE_ACTIONS[module]) map[module][a] = g[a] === true
    if (map[module].create || map[module].edit || map[module].delete) map[module].view = true
  }
  return map
}

/** role_permissions rows to a full map (missing modules are all off). */
export function rowsToPermissionMap(rows: PermissionRow[] | null | undefined): PermissionMap {
  const map = emptyPermissionMap()
  for (const row of rows ?? []) {
    if (!isPermissionModule(row.module)) continue
    map[row.module] = {
      view: !!row.can_view,
      create: !!row.can_create,
      edit: !!row.can_edit,
      delete: !!row.can_delete,
    }
  }
  return normalisePermissionMap(map)
}

/** A map to role_permissions rows for one role, one row per module. */
export function permissionMapToRows(roleId: string, map: PermissionMap) {
  return PERMISSION_MODULES.map((module) => ({
    role_id: roleId,
    module,
    can_view: map[module].view,
    can_create: map[module].create,
    can_edit: map[module].edit,
    can_delete: map[module].delete,
  }))
}

export function grants(map: PermissionMap, module: PermissionModule, action: PermissionAction) {
  return map[module]?.[action] === true
}

export { PERMISSION_ACTIONS }
