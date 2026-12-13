import { describe, expect, test } from 'vitest'
import type { ParentChild, ParentRelationship } from '@/types'
import { diffChildLinks } from './parentLinks'

const child = (id: string, relationship: ParentRelationship = 'parent'): ParentChild => ({
  id,
  full_name: `Child ${id}`,
  class_name: null,
  status: 'active',
  photo_url: null,
  relationship,
})

describe('diffChildLinks', () => {
  test('nothing to send when the list is unchanged', () => {
    const list = [child('a'), child('b', 'guardian')]
    expect(diffChildLinks(list, [...list])).toEqual({ link: [], unlink: [] })
  })

  test('a new parent links every child on the list', () => {
    expect(diffChildLinks([], [child('a'), child('b', 'guardian')])).toEqual({
      link: [
        { studentId: 'a', relationship: 'parent' },
        { studentId: 'b', relationship: 'guardian' },
      ],
      unlink: [],
    })
  })

  test('added, removed and changed children are told apart', () => {
    const before = [child('a'), child('b'), child('c')]
    const after = [child('a'), child('b', 'step_parent'), child('d', 'guardian')]
    expect(diffChildLinks(before, after)).toEqual({
      link: [
        { studentId: 'b', relationship: 'step_parent' },
        { studentId: 'd', relationship: 'guardian' },
      ],
      unlink: ['c'],
    })
  })

  test('a child removed and picked again with the same relationship is left alone', () => {
    expect(diffChildLinks([child('a', 'guardian')], [child('a', 'guardian')])).toEqual({
      link: [],
      unlink: [],
    })
  })
})
