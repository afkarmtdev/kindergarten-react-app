import type {
  PermissionAction,
  PermissionMap,
  PermissionModule,
  StaffAccess,
} from '@kindergarten/types'

/**
 * Which grant each authenticated /api request needs. Pure, so every rule is unit tested.
 *
 * - `self`: any login, even one with no role (only GET /api/access/me).
 * - `staff`: any login with a role. Kept for lookups every screen needs: the student and class
 *   pickers, the two dashboard counts and the school info every page loads.
 * - `superadmin`: the Permissions module.
 * - `any`: at least one of the listed grants.
 *
 * A path no rule matches is refused for everyone but a superadmin, so a new route stays
 * closed until it is added here (accessRules.test.ts checks every mounted prefix).
 */
export type Requirement =
  | { kind: 'self' }
  | { kind: 'staff' }
  | { kind: 'superadmin' }
  | { kind: 'any'; of: [PermissionModule, PermissionAction][] }

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface Rule {
  method: Method | '*'
  /** Matched against the path after /api, e.g. /students/123 */
  path: RegExp
  need: Requirement
}

const ID = '[^/]+'
const self: Requirement = { kind: 'self' }
const staff: Requirement = { kind: 'staff' }
const superadmin: Requirement = { kind: 'superadmin' }
const can = (module: PermissionModule, action: PermissionAction): Requirement => ({
  kind: 'any',
  of: [[module, action]],
})
const canAny = (...of: [PermissionModule, PermissionAction][]): Requirement => ({ kind: 'any', of })

const rule = (method: Rule['method'], path: string, need: Requirement): Rule => ({
  method,
  path: new RegExp(`^${path}/?$`),
  need,
})

/** Specific rules first; the first match wins. */
const SPECIAL_RULES: Rule[] = [
  rule('GET', '/access/me', self),
  rule('*', '/permissions(/.*)?', superadmin),

  // Students
  rule('GET', '/students', staff),
  rule('GET', '/students/count', staff),
  rule('GET', `/students/${ID}`, canAny(['students', 'view'], ['portfolio', 'view'])),
  rule('POST', '/students/bulk', can('students', 'create')),
  // Enrol a child: fees and the enquiry are checked again inside the route (lib/enrol.ts)
  rule('GET', '/students/enrol/parent', can('students', 'create')),
  rule('POST', '/students/enrol', can('students', 'create')),
  rule('POST', '/students/bulk-delete', can('students', 'delete')),
  rule('POST', '/students/bulk-status', can('students', 'edit')),

  // Attendance: saving is an upsert, so marking and changing are both "edit"
  rule('POST', '/attendance(/bulk)?', can('attendance', 'edit')),

  // Classes
  rule('GET', '/classes', staff),
  rule('GET', '/classes/count', staff),
  // The class pickers default to the current academic year
  rule('GET', '/classes/years', staff),
  rule('POST', `/classes/${ID}/graduate`, can('classes', 'edit')),
  // Moves students and closes last year's batches; creating the new batches is plain "create"
  rule('POST', '/classes/rollover', can('classes', 'edit')),
  rule('POST', '/classes/bulk-delete', can('classes', 'delete')),

  // Fees
  rule('POST', '/fees/generate', can('fees', 'create')),
  rule('PUT', `/fees/${ID}/payment`, can('fees', 'edit')),
  rule('POST', '/fees/bulk-delete', can('fees', 'delete')),
  rule('POST', '/fee-plans/bulk-delete', can('fees', 'delete')),
  // Record payment previews the next receipt number
  rule('GET', `/document-numbering/${ID}`, canAny(['settings', 'view'], ['fees', 'edit'])),

  // Incidents
  rule('POST', '/incidents/bulk-delete', can('incidents', 'delete')),
  rule('POST', '/incidents/bulk-status', can('incidents', 'edit')),

  // Announcements: pinning is a change to existing posts
  rule('POST', '/announcements/bulk-delete', can('announcements', 'delete')),
  rule('POST', '/announcements/bulk-pin', can('announcements', 'edit')),

  // Testimonials: showing or hiding is a change to existing quotes
  rule('POST', '/testimonials/bulk-delete', can('testimonials', 'delete')),
  rule('POST', '/testimonials/bulk-visibility', can('testimonials', 'edit')),

  // Gallery: showing or hiding is a change to existing photos
  rule('POST', '/gallery/bulk-delete', can('gallery', 'delete')),
  rule('POST', '/gallery/bulk-visibility', can('gallery', 'edit')),

  // Art wall: showing or hiding is a change to existing artwork
  rule('POST', '/art-wall/bulk-delete', can('art_wall', 'delete')),
  rule('POST', '/art-wall/bulk-visibility', can('art_wall', 'edit')),
  // Careers: publishing, closing or drafting postings is a change to existing ones
  rule('POST', '/careers/postings/bulk-delete', can('careers', 'delete')),
  rule('POST', '/careers/postings/bulk-status', can('careers', 'edit')),
  rule('POST', '/careers/applications/bulk-delete', can('careers', 'delete')),
  rule('POST', '/careers/applications/bulk-status', can('careers', 'edit')),
  // Daily reports: the day sheet saves new and changed rows in one upsert
  rule('POST', '/daily-reports/bulk-upsert', can('daily_reports', 'edit')),
  rule('POST', '/daily-reports/bulk-delete', can('daily_reports', 'delete')),

  // Enquiries
  rule('POST', '/inquiries/bulk-delete', can('inquiries', 'delete')),
  rule('POST', '/inquiries/bulk-status', can('inquiries', 'edit')),

  // School info is read by every admin page and print view
  rule('GET', '/school-info', staff),

  // Parents: portal access and sessions change the parent record
  rule('GET', `/parents/by-student/${ID}`, canAny(['parents', 'view'], ['students', 'view'])),
  rule('POST', `/parents/${ID}/access-code`, can('parents', 'edit')),
  rule('PUT', `/parents/${ID}/portal-pin`, can('parents', 'edit')),
  rule('DELETE', `/parents/${ID}/portal-access`, can('parents', 'edit')),
  rule('POST', `/parents/${ID}/link-student`, can('parents', 'edit')),
  rule('DELETE', `/parents/${ID}/unlink-student/${ID}`, can('parents', 'edit')),
  rule('DELETE', `/parents/${ID}/sessions/${ID}`, can('parents', 'edit')),
  rule('POST', '/parents/bulk-delete', can('parents', 'delete')),

  // Upserts: one save covers new and changed rows
  rule('PUT', `/daily-reports/${ID}/${ID}`, can('daily_reports', 'edit')),
  rule('PUT', `/medical-profiles/${ID}`, can('medical', 'edit')),
  rule('PUT', `/portfolio-reports/${ID}/${ID}`, can('portfolio', 'edit')),
]

/** Mount prefix to module; the HTTP method picks the action. */
const PREFIX_MODULES: [prefix: string, module: PermissionModule][] = [
  ['/students', 'students'],
  ['/attendance', 'attendance'],
  ['/classes', 'classes'],
  ['/gallery', 'gallery'],
  ['/announcements', 'announcements'],
  ['/document-numbering', 'settings'],
  ['/fee-plans', 'fees'],
  ['/fees', 'fees'],
  ['/school-info', 'settings'],
  ['/testimonials', 'testimonials'],
  ['/inquiries', 'inquiries'],
  ['/art-wall', 'art_wall'],
  ['/parents', 'parents'],
  ['/daily-reports', 'daily_reports'],
  ['/portfolio-entries', 'portfolio'],
  ['/portfolio-reports', 'portfolio'],
  ['/medical-profiles', 'medical'],
  ['/incidents', 'incidents'],
  ['/careers', 'careers'],
]

const METHOD_ACTIONS: Record<string, PermissionAction> = {
  GET: 'view',
  HEAD: 'view',
  POST: 'create',
  PUT: 'edit',
  PATCH: 'edit',
  DELETE: 'delete',
}

export const MOUNTED_PREFIXES = PREFIX_MODULES.map(([prefix]) => prefix)

/** What a request needs, or null when no rule covers it (superadmin only). */
export function resolveRequirement(method: string, apiPath: string): Requirement | null {
  const m = method.toUpperCase()
  const verb = m === 'HEAD' ? 'GET' : m
  for (const r of SPECIAL_RULES) {
    if ((r.method === '*' || r.method === verb) && r.path.test(apiPath)) return r.need
  }
  const action = METHOD_ACTIONS[m]
  if (!action) return null
  for (const [prefix, module] of PREFIX_MODULES) {
    if (apiPath === prefix || apiPath.startsWith(`${prefix}/`)) return can(module, action)
  }
  return null
}

function hasGrant(
  permissions: PermissionMap,
  [module, action]: [PermissionModule, PermissionAction]
) {
  return permissions[module]?.[action] === true
}

export function isAllowed(need: Requirement | null, access: StaffAccess): boolean {
  if (need?.kind === 'self') return true
  if (access.is_superadmin) return true
  if (!need || !access.role) return false
  if (need.kind === 'staff') return true
  if (need.kind === 'superadmin') return false
  return need.of.some((grant) => hasGrant(access.permissions, grant))
}
