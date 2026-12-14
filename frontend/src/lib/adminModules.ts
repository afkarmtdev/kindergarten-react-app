import type { PermissionModule } from '@/types'

/**
 * Admin route prefix to the permission module whose `view` grant opens it. Used by the
 * sidebar, the command palette and the landing redirect. Settings is not listed: everyone
 * keeps Appearance there; its school sections check `settings` themselves.
 */
export const ROUTE_MODULES: [prefix: string, module: PermissionModule][] = [
  ['/admin/dashboard', 'dashboard'],
  ['/admin/students', 'students'],
  ['/admin/classes', 'classes'],
  ['/admin/parents', 'parents'],
  ['/admin/attendance', 'attendance'],
  ['/admin/daily-reports', 'daily_reports'],
  ['/admin/incidents', 'incidents'],
  ['/admin/fees', 'fees'],
  ['/admin/fee-plans', 'fees'],
  ['/admin/announcements', 'announcements'],
  ['/admin/gallery', 'gallery'],
  ['/admin/art-wall', 'art_wall'],
  ['/admin/testimonials', 'testimonials'],
  ['/admin/inquiries', 'inquiries'],
  ['/admin/careers', 'careers'],
]

export const PERMISSIONS_PATH = '/admin/permissions'
export const ROLES_PATH = '/admin/roles'

/** Sidebar pages only a superadmin opens: they have no row in the role grid */
export const SUPERADMIN_PATHS = [PERMISSIONS_PATH, ROLES_PATH]

export function moduleForPath(path: string): PermissionModule | null {
  for (const [prefix, module] of ROUTE_MODULES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return module
  }
  return null
}

/**
 * Where to land a login: the first sidebar page its role can view, else Settings (everyone
 * with a role keeps Appearance there). Null when the login has no role at all.
 */
export function firstAllowedPath(
  hasRole: boolean,
  can: (module: PermissionModule) => boolean
): string | null {
  if (!hasRole) return null
  const hit = ROUTE_MODULES.find(([, module]) => can(module))
  return hit ? hit[0] : '/admin/settings'
}
