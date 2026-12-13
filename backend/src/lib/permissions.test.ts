import { describe, test, expect } from 'bun:test'
import { MODULE_ACTIONS, PERMISSION_MODULES } from '@kindergarten/types'
import {
  emptyPermissionMap,
  fullPermissionMap,
  normalisePermissionMap,
  permissionMapToRows,
  rowsToPermissionMap,
} from './permissions'

describe('emptyPermissionMap / fullPermissionMap', () => {
  test('empty has every module with every action off', () => {
    const map = emptyPermissionMap()
    expect(Object.keys(map)).toEqual([...PERMISSION_MODULES])
    expect(map.students).toEqual({ view: false, create: false, edit: false, delete: false })
  })

  test('full turns on only the actions each module has', () => {
    const map = fullPermissionMap()
    expect(map.students).toEqual({ view: true, create: true, edit: true, delete: true })
    expect(map.dashboard).toEqual({ view: true, create: false, edit: false, delete: false })
    expect(map.attendance).toEqual({ view: true, create: false, edit: true, delete: false })
    for (const m of PERMISSION_MODULES) {
      for (const a of MODULE_ACTIONS[m]) expect(map[m][a]).toBe(true)
    }
  })
})

describe('normalisePermissionMap', () => {
  test('drops unknown modules and non-boolean values', () => {
    const map = normalisePermissionMap({ nope: { view: true }, fees: { view: 'yes', edit: true } })
    expect('nope' in map).toBe(false)
    expect(map.fees).toEqual({ view: true, create: false, edit: true, delete: false })
  })

  test('forces off actions a module does not have', () => {
    const map = normalisePermissionMap({
      dashboard: { view: true, create: true, edit: true, delete: true },
    })
    expect(map.dashboard).toEqual({ view: true, create: false, edit: false, delete: false })
  })

  test('create, edit or delete turns view on', () => {
    expect(normalisePermissionMap({ gallery: { delete: true } }).gallery.view).toBe(true)
    expect(normalisePermissionMap({ attendance: { edit: true } }).attendance.view).toBe(true)
  })

  test('garbage input gives an empty map', () => {
    expect(normalisePermissionMap(null)).toEqual(emptyPermissionMap())
    expect(normalisePermissionMap('x')).toEqual(emptyPermissionMap())
  })
})

describe('rows <-> map', () => {
  test('rowsToPermissionMap fills missing modules with off and ignores unknown ones', () => {
    const map = rowsToPermissionMap([
      { module: 'fees', can_view: true, can_create: true, can_edit: false, can_delete: false },
      { module: 'legacy', can_view: true, can_create: true, can_edit: true, can_delete: true },
    ])
    expect(map.fees).toEqual({ view: true, create: true, edit: false, delete: false })
    expect(map.students.view).toBe(false)
    expect('legacy' in map).toBe(false)
  })

  test('rowsToPermissionMap handles null', () => {
    expect(rowsToPermissionMap(null)).toEqual(emptyPermissionMap())
  })

  test('permissionMapToRows writes one row per module', () => {
    const rows = permissionMapToRows('role-1', fullPermissionMap())
    expect(rows).toHaveLength(PERMISSION_MODULES.length)
    expect(rows.find((r) => r.module === 'inquiries')).toEqual({
      role_id: 'role-1',
      module: 'inquiries',
      can_view: true,
      can_create: false,
      can_edit: true,
      can_delete: false,
    })
  })
})
