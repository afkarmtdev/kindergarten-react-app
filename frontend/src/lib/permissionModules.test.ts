import { describe, expect, test } from 'vitest'
import { PERMISSION_MODULES } from '@/types'
import {
  MODULE_GROUPS,
  columnState,
  emptyGrid,
  rowState,
  toggleAction,
  toggleColumn,
  toggleRow,
  viewableCount,
} from './permissionModules'

describe('MODULE_GROUPS', () => {
  test('lists every module exactly once', () => {
    const listed = MODULE_GROUPS.flatMap((g) => g.modules)
    expect([...listed].sort()).toEqual([...PERMISSION_MODULES].sort())
    expect(new Set(listed).size).toBe(listed.length)
  })
})

describe('toggleAction', () => {
  test('create, edit or delete brings view with it', () => {
    const map = toggleAction(emptyGrid(), 'fees', 'delete')
    expect(map.fees).toEqual({ view: true, create: false, edit: false, delete: true })
  })

  test('dropping view drops everything', () => {
    let map = toggleAction(emptyGrid(), 'fees', 'edit')
    map = toggleAction(map, 'fees', 'create')
    map = toggleAction(map, 'fees', 'view')
    expect(map.fees).toEqual({ view: false, create: false, edit: false, delete: false })
  })

  test('ignores actions the module does not have', () => {
    const map = emptyGrid()
    expect(toggleAction(map, 'dashboard', 'delete')).toBe(map)
  })

  test('does not touch other modules', () => {
    const map = toggleAction(emptyGrid(), 'gallery', 'view')
    expect(map.students.view).toBe(false)
  })
})

describe('rows', () => {
  test('toggleRow turns on every action the module has, then all off', () => {
    let map = toggleRow(emptyGrid(), 'attendance')
    expect(map.attendance).toEqual({ view: true, create: false, edit: true, delete: false })
    expect(rowState(map, 'attendance')).toBe('all')
    map = toggleRow(map, 'attendance')
    expect(rowState(map, 'attendance')).toBe('none')
  })

  test('a partly ticked row reads as some, and toggling fills it', () => {
    const map = toggleAction(emptyGrid(), 'students', 'view')
    expect(rowState(map, 'students')).toBe('some')
    expect(rowState(toggleRow(map, 'students'), 'students')).toBe('all')
  })
})

describe('columns', () => {
  test('toggleColumn view ticks view on every module', () => {
    const map = toggleColumn(emptyGrid(), 'view')
    expect(columnState(map, 'view')).toBe('all')
    expect(viewableCount(map)).toBe(PERMISSION_MODULES.length)
  })

  test('toggleColumn delete only touches modules with delete, and brings view', () => {
    const map = toggleColumn(emptyGrid(), 'delete')
    expect(map.fees).toEqual({ view: true, create: false, edit: false, delete: true })
    expect(map.attendance.view).toBe(false)
    expect(map.dashboard.view).toBe(false)
  })

  test('clearing the view column clears everything', () => {
    let map = toggleColumn(emptyGrid(), 'edit')
    map = toggleColumn(map, 'view')
    expect(columnState(map, 'view')).toBe('all')
    map = toggleColumn(map, 'view')
    expect(viewableCount(map)).toBe(0)
    expect(columnState(map, 'edit')).toBe('none')
  })
})
