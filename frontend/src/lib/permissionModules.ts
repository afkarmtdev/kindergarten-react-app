import {
  MODULE_ACTIONS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type ModuleGrant,
  type PermissionAction,
  type PermissionMap,
  type PermissionModule,
} from '@/types'
import type { TranslationKey } from '@/lib/translations'

export const MODULE_LABELS: Record<PermissionModule, TranslationKey> = {
  dashboard: 'dashboard',
  students: 'students',
  medical: 'permModuleMedical',
  portfolio: 'permModulePortfolio',
  classes: 'classes',
  parents: 'parents',
  attendance: 'attendance',
  daily_reports: 'dailyReports',
  incidents: 'incidents',
  fees: 'fees',
  announcements: 'announcements',
  gallery: 'gallery',
  art_wall: 'artWall',
  testimonials: 'testimonials',
  inquiries: 'inquiries',
  careers: 'careers',
  settings: 'settingsPage',
}

export const MODULE_HINTS: Record<PermissionModule, TranslationKey> = {
  dashboard: 'permHintDashboard',
  students: 'permHintStudents',
  medical: 'permHintMedical',
  portfolio: 'permHintPortfolio',
  classes: 'permHintClasses',
  parents: 'permHintParents',
  attendance: 'permHintAttendance',
  daily_reports: 'permHintDailyReports',
  incidents: 'permHintIncidents',
  fees: 'permHintFees',
  announcements: 'permHintAnnouncements',
  gallery: 'permHintGallery',
  art_wall: 'permHintArtWall',
  testimonials: 'permHintTestimonials',
  inquiries: 'permHintInquiries',
  careers: 'permHintCareers',
  settings: 'permHintSettings',
}

export const ACTION_LABELS: Record<PermissionAction, TranslationKey> = {
  view: 'permActionView',
  create: 'permActionCreate',
  edit: 'permActionEdit',
  delete: 'permActionDelete',
}

/** The grid's rows, grouped the way the sidebar groups the pages. */
export const MODULE_GROUPS: { label?: TranslationKey; modules: PermissionModule[] }[] = [
  { modules: ['dashboard'] },
  { label: 'people', modules: ['students', 'medical', 'portfolio', 'classes', 'parents'] },
  { label: 'daily', modules: ['attendance', 'daily_reports', 'incidents'] },
  { label: 'finance', modules: ['fees'] },
  { label: 'content', modules: ['announcements', 'gallery', 'art_wall', 'testimonials'] },
  { modules: ['inquiries', 'careers', 'settings'] },
]

export const hasAction = (module: PermissionModule, action: PermissionAction) =>
  MODULE_ACTIONS[module].includes(action)

const NO_GRANT: ModuleGrant = { view: false, create: false, edit: false, delete: false }

export function emptyGrid(): PermissionMap {
  const map = {} as PermissionMap
  for (const m of PERMISSION_MODULES) map[m] = { ...NO_GRANT }
  return map
}

/** Same rule as the API: create, edit or delete brings view; dropping view drops the rest. */
function settle(grant: ModuleGrant, changed: PermissionAction): ModuleGrant {
  if (changed === 'view' && !grant.view) return { ...NO_GRANT }
  if (changed !== 'view' && grant[changed]) return { ...grant, view: true }
  return grant
}

export function toggleAction(
  map: PermissionMap,
  module: PermissionModule,
  action: PermissionAction
): PermissionMap {
  if (!hasAction(module, action)) return map
  const next = { ...map[module], [action]: !map[module][action] }
  return { ...map, [module]: settle(next, action) }
}

/** Every action the module has, or none. */
export function rowState(map: PermissionMap, module: PermissionModule): 'all' | 'some' | 'none' {
  const actions = MODULE_ACTIONS[module]
  const on = actions.filter((a) => map[module][a]).length
  return on === 0 ? 'none' : on === actions.length ? 'all' : 'some'
}

export function toggleRow(map: PermissionMap, module: PermissionModule): PermissionMap {
  const turnOn = rowState(map, module) !== 'all'
  const grant = { ...NO_GRANT }
  if (turnOn) for (const a of MODULE_ACTIONS[module]) grant[a] = true
  return { ...map, [module]: grant }
}

/** One action across every module that has it. */
export function columnState(map: PermissionMap, action: PermissionAction): 'all' | 'some' | 'none' {
  const modules = PERMISSION_MODULES.filter((m) => hasAction(m, action))
  const on = modules.filter((m) => map[m][action]).length
  return on === 0 ? 'none' : on === modules.length ? 'all' : 'some'
}

export function toggleColumn(map: PermissionMap, action: PermissionAction): PermissionMap {
  const turnOn = columnState(map, action) !== 'all'
  const next = { ...map }
  for (const m of PERMISSION_MODULES) {
    if (!hasAction(m, action)) continue
    next[m] = settle({ ...map[m], [action]: turnOn }, action)
  }
  return next
}

/** Modules the role can at least view, for the Roles list. */
export function viewableCount(map: PermissionMap) {
  return PERMISSION_MODULES.filter((m) => map[m]?.view).length
}

export { PERMISSION_ACTIONS, PERMISSION_MODULES }
