import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type {
  PermissionAction,
  PermissionMap,
  PermissionModule,
  StaffAccess,
} from '@kindergarten/types'
import { isAllowed, resolveRequirement, type Requirement } from './accessRules'
import { emptyPermissionMap } from './permissions'

const ID = '11111111-1111-4111-8111-111111111111'
const ID2 = '22222222-2222-4222-8222-222222222222'

type Case = [method: string, path: string, module: PermissionModule, action: PermissionAction]

const need = (module: PermissionModule, action: PermissionAction): Requirement => ({
  kind: 'any',
  of: [[module, action]],
})

function roleWith(
  grants: Partial<Record<keyof PermissionMap, Partial<PermissionMap['students']>>>
) {
  const permissions = emptyPermissionMap()
  for (const [m, g] of Object.entries(grants))
    Object.assign(permissions[m as keyof PermissionMap], g)
  const access: StaffAccess = {
    role: { id: 'r1', name: 'Teacher', key: 'teacher' },
    is_superadmin: false,
    permissions,
  }
  return access
}

const NO_ROLE: StaffAccess = { role: null, is_superadmin: false, permissions: emptyPermissionMap() }
const SUPER: StaffAccess = {
  role: { id: 'r0', name: 'Superadmin', key: 'superadmin' },
  is_superadmin: true,
  permissions: emptyPermissionMap(),
}

describe('resolveRequirement: method picks the action', () => {
  test.each<Case>([
    ['GET', '/gallery', 'gallery', 'view'],
    ['POST', '/gallery', 'gallery', 'create'],
    ['PUT', `/gallery/${ID}`, 'gallery', 'edit'],
    ['DELETE', `/gallery/${ID}`, 'gallery', 'delete'],
    ['GET', '/fee-plans', 'fees', 'view'],
    ['DELETE', `/fee-plans/${ID}`, 'fees', 'delete'],
    ['GET', '/fees/annual-report', 'fees', 'view'],
    ['GET', `/students/${ID}/timeline`, 'students', 'view'],
    ['PUT', `/inquiries/${ID}/status`, 'inquiries', 'edit'],
    ['PUT', `/careers/applications/${ID}/status`, 'careers', 'edit'],
    ['GET', `/incidents/by-student/${ID}`, 'incidents', 'view'],
    ['GET', `/art-wall/by-student/${ID}`, 'art_wall', 'view'],
    ['GET', `/attendance/date/2026-12-13`, 'attendance', 'view'],
    ['GET', '/attendance/sheet', 'attendance', 'view'],
    ['GET', '/attendance/stats/summary', 'attendance', 'view'],
    ['GET', '/fees/summary', 'fees', 'view'],
    ['PUT', '/school-info', 'settings', 'edit'],
    ['PUT', '/school-info/landing', 'settings', 'edit'],
    ['PUT', '/document-numbering/receipt', 'settings', 'edit'],
    ['GET', `/portfolio-entries/${ID}/report/2026-T1`, 'portfolio', 'view'],
    ['HEAD', '/gallery', 'gallery', 'view'],
  ])('%s %s needs %s.%s', (method, path, module, action) => {
    expect(resolveRequirement(method, path)).toEqual(need(module, action))
  })
})

describe('resolveRequirement: actions that do not follow the method', () => {
  test.each<Case>([
    ['POST', '/students/bulk', 'students', 'create'],
    ['POST', '/students/enrol', 'students', 'create'],
    ['GET', '/students/enrol/parent', 'students', 'create'],
    ['POST', '/students/bulk-delete', 'students', 'delete'],
    ['POST', '/students/bulk-status', 'students', 'edit'],
    ['POST', '/attendance', 'attendance', 'edit'],
    ['POST', '/attendance/bulk', 'attendance', 'edit'],
    ['POST', `/classes/${ID}/graduate`, 'classes', 'edit'],
    ['POST', '/classes/rollover', 'classes', 'edit'],
    ['POST', '/classes/bulk-delete', 'classes', 'delete'],
    ['POST', '/classes/copy-year', 'classes', 'create'],
    ['GET', '/classes/teachers', 'classes', 'view'],
    ['GET', `/students/${ID}/enrolments`, 'students', 'view'],
    ['POST', '/fees/generate', 'fees', 'create'],
    ['PUT', `/fees/${ID}/payment`, 'fees', 'edit'],
    ['POST', '/fees/bulk-delete', 'fees', 'delete'],
    ['POST', '/fee-plans/bulk-delete', 'fees', 'delete'],
    ['POST', '/incidents/bulk-delete', 'incidents', 'delete'],
    ['POST', '/incidents/bulk-status', 'incidents', 'edit'],
    ['POST', '/announcements/bulk-delete', 'announcements', 'delete'],
    ['POST', '/announcements/bulk-pin', 'announcements', 'edit'],
    ['POST', '/testimonials/bulk-delete', 'testimonials', 'delete'],
    ['POST', '/testimonials/bulk-visibility', 'testimonials', 'edit'],
    ['POST', '/gallery/bulk-delete', 'gallery', 'delete'],
    ['POST', '/gallery/bulk-visibility', 'gallery', 'edit'],
    ['POST', '/art-wall/bulk-delete', 'art_wall', 'delete'],
    ['POST', '/art-wall/bulk-visibility', 'art_wall', 'edit'],
    ['POST', '/careers/postings/bulk-delete', 'careers', 'delete'],
    ['POST', '/careers/postings/bulk-status', 'careers', 'edit'],
    ['POST', '/careers/applications/bulk-delete', 'careers', 'delete'],
    ['POST', '/careers/applications/bulk-status', 'careers', 'edit'],
    ['PUT', `/careers/applications/${ID}`, 'careers', 'edit'],
    ['POST', '/daily-reports/bulk-upsert', 'daily_reports', 'edit'],
    ['POST', '/daily-reports/bulk-delete', 'daily_reports', 'delete'],
    ['POST', '/inquiries/bulk-delete', 'inquiries', 'delete'],
    ['POST', '/inquiries/bulk-status', 'inquiries', 'edit'],
    ['POST', '/inquiries', 'inquiries', 'create'],
    ['PUT', `/inquiries/${ID}/status`, 'inquiries', 'edit'],
    ['POST', `/parents/${ID}/access-code`, 'parents', 'edit'],
    ['PUT', `/parents/${ID}/portal-pin`, 'parents', 'edit'],
    ['DELETE', `/parents/${ID}/portal-access`, 'parents', 'edit'],
    ['DELETE', `/parents/${ID}/sessions/${ID2}`, 'parents', 'edit'],
    ['DELETE', `/parents/${ID}/unlink-student/${ID2}`, 'parents', 'edit'],
    ['POST', `/parents/${ID}/link-student`, 'parents', 'edit'],
    ['POST', '/parents/bulk-delete', 'parents', 'delete'],
    ['PUT', `/daily-reports/${ID}/2026-12-13`, 'daily_reports', 'edit'],
    ['PUT', `/medical-profiles/${ID}`, 'medical', 'edit'],
    ['PUT', `/portfolio-reports/${ID}/2026-T1`, 'portfolio', 'edit'],
  ])('%s %s needs %s.%s', (method, path, module, action) => {
    expect(resolveRequirement(method, path)).toEqual(need(module, action))
  })

  test('student and class pickers, counts and school info are open to staff', () => {
    for (const path of [
      '/students',
      '/students/count',
      '/classes',
      '/classes/count',
      '/classes/years',
      '/school-info',
    ]) {
      expect(resolveRequirement('GET', path)).toEqual({ kind: 'staff' })
    }
  })

  test('one student is readable with students or portfolio view', () => {
    expect(resolveRequirement('GET', `/students/${ID}`)).toEqual({
      kind: 'any',
      of: [
        ['students', 'view'],
        ['portfolio', 'view'],
      ],
    })
  })

  test('receipt numbering is readable from settings view or fees edit', () => {
    expect(resolveRequirement('GET', '/document-numbering/receipt')).toEqual({
      kind: 'any',
      of: [
        ['settings', 'view'],
        ['fees', 'edit'],
      ],
    })
  })

  test('access/me is open to every login; permissions is superadmin only', () => {
    expect(resolveRequirement('GET', '/access/me')).toEqual({ kind: 'self' })
    expect(resolveRequirement('GET', '/permissions/roles')).toEqual({ kind: 'superadmin' })
    expect(resolveRequirement('POST', `/permissions/staff/${ID}/link`)).toEqual({
      kind: 'superadmin',
    })
    expect(resolveRequirement('DELETE', '/permissions')).toEqual({ kind: 'superadmin' })
  })

  test('unknown paths and methods have no rule', () => {
    expect(resolveRequirement('GET', '/secret-new-route')).toBeNull()
    expect(resolveRequirement('OPTIONS', '/students')).toBeNull()
    expect(resolveRequirement('GET', '/studentsx')).toBeNull()
  })
})

describe('every route mounted behind auth has a rule', () => {
  const source = readFileSync(join(import.meta.dir, '..', 'index.ts'), 'utf8')
  const afterAuth = source.slice(source.indexOf('return authMiddleware(c, next)'))
  const prefixes = [...afterAuth.matchAll(/app\.route\('\/api(\/[^']+)'/g)].map((m) => m[1])

  test('found the mounted routes', () => {
    expect(prefixes.length).toBeGreaterThan(15)
  })

  test.each(prefixes.map((p) => [p]))('%s resolves for GET', (prefix) => {
    const path = prefix === '/access' ? '/access/me' : prefix
    expect(resolveRequirement('GET', path)).not.toBeNull()
  })
})

describe('isAllowed', () => {
  const teacher = roleWith({ attendance: { view: true, edit: true }, students: { view: true } })

  test('a grant the role has passes; one it lacks fails', () => {
    expect(isAllowed(need('attendance', 'edit'), teacher)).toBe(true)
    expect(isAllowed(need('students', 'delete'), teacher)).toBe(false)
    expect(isAllowed(need('fees', 'view'), teacher)).toBe(false)
  })

  test('any-of passes when one grant matches', () => {
    const req: Requirement = {
      kind: 'any',
      of: [
        ['fees', 'view'],
        ['students', 'view'],
      ],
    }
    expect(isAllowed(req, teacher)).toBe(true)
  })

  test('staff lookups need a role, not a grant', () => {
    expect(isAllowed({ kind: 'staff' }, roleWith({}))).toBe(true)
    expect(isAllowed({ kind: 'staff' }, NO_ROLE)).toBe(false)
  })

  test('superadmin-only paths refuse everyone else', () => {
    expect(isAllowed({ kind: 'superadmin' }, teacher)).toBe(false)
    expect(isAllowed({ kind: 'superadmin' }, SUPER)).toBe(true)
  })

  test('superadmin passes every rule, including unknown paths', () => {
    expect(isAllowed(need('fees', 'delete'), SUPER)).toBe(true)
    expect(isAllowed(null, SUPER)).toBe(true)
  })

  test('unknown paths are refused for roles', () => {
    expect(isAllowed(null, teacher)).toBe(false)
  })

  test('a login with no role only reaches self', () => {
    expect(isAllowed({ kind: 'self' }, NO_ROLE)).toBe(true)
    expect(isAllowed(need('dashboard', 'view'), NO_ROLE)).toBe(false)
  })
})
