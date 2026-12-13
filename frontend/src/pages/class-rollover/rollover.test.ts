import { describe, it, expect } from 'vitest'
import type { ClassRoom } from '@/types'
import {
  GRADUATE,
  LEAVE,
  buildPlans,
  missingBatches,
  suggestDestinations,
  tallyRollover,
} from './rollover'

const batch = (id: string, name: string, extra: Partial<ClassRoom> = {}): ClassRoom => ({
  id,
  name,
  academic_year: '2026',
  status: 'active',
  teacher_name: 'Cikgu',
  capacity: 20,
  created_at: '2026-01-01',
  ...extra,
})

describe('missingBatches', () => {
  it('copies batches whose name is not in the new year yet', () => {
    const drafts = missingBatches(
      [
        batch('a', 'Rose', { level: 4, teacher_id: 't1', capacity: 18 }),
        batch('b', 'Lily', { level: 5 }),
      ],
      [batch('x', ' lily ', { academic_year: '2027' })]
    )
    expect(drafts).toEqual([
      {
        key: 'a',
        include: true,
        name: 'Rose',
        level: 4,
        teacher_id: 't1',
        teacher_name: 'Cikgu',
        typed_teacher: false,
        capacity: 18,
      },
    ])
  })

  it('copies a name once when two batches share it', () => {
    expect(missingBatches([batch('a', 'Rose'), batch('b', 'rose')], [])).toHaveLength(1)
  })
})

describe('suggestDestinations', () => {
  const targets = [
    batch('n5a', 'Lily', { level: 5 }),
    batch('n5b', 'Orkid', { level: 5 }),
    batch('n6', 'Melur', { level: 6 }),
  ]

  it('moves each level up one and graduates the top level', () => {
    expect(
      suggestDestinations(
        [
          batch('a', 'Rose', { level: 4 }),
          batch('b', 'Lily', { level: 5 }),
          batch('c', 'Melur', { level: 6 }),
        ],
        targets
      )
    ).toEqual({ a: 'n5a', b: 'n6', c: GRADUATE })
  })

  it('spreads batches of one level over the batches above, in name order', () => {
    expect(
      suggestDestinations(
        [
          batch('z', 'Zinnia', { level: 4 }),
          batch('a', 'Aster', { level: 4 }),
          batch('m', 'Mawar', { level: 4 }),
        ],
        targets
      )
    ).toEqual({ a: 'n5a', m: 'n5b', z: 'n5a' })
  })

  it('leaves a batch unset when it has no level or nothing above it', () => {
    expect(suggestDestinations([batch('a', 'Rose'), batch('b', 'Lily', { level: 5 })], [])).toEqual(
      { a: '', b: '' }
    )
  })
})

describe('buildPlans', () => {
  const source = [batch('a', 'Rose'), batch('b', 'Lily')]

  it('sends only the exceptions that differ from the class', () => {
    expect(
      buildPlans(source, { a: 'n1', b: GRADUATE }, { a: { s1: LEAVE, s2: 'n1' }, b: { s3: 'n1' } })
    ).toEqual([
      { class_id: 'a', to: 'n1', exceptions: [{ student_id: 's1', to: LEAVE }] },
      { class_id: 'b', to: GRADUATE, exceptions: [{ student_id: 's3', to: 'n1' }] },
    ])
  })

  it('omits the exceptions key when there are none', () => {
    expect(buildPlans(source, { a: 'n1', b: 'n1' }, {})).toEqual([
      { class_id: 'a', to: 'n1' },
      { class_id: 'b', to: 'n1' },
    ])
  })
})

describe('tallyRollover', () => {
  it('counts students by where they end up', () => {
    const source = [
      batch('a', 'Rose', { student_count: 10 }),
      batch('b', 'Lily', { student_count: 8 }),
      batch('c', 'Empty', { student_count: 0 }),
    ]
    expect(
      tallyRollover(
        source,
        { a: 'n1', b: GRADUATE, c: 'n2' },
        { a: { s1: LEAVE, s2: 'n2', s3: 'n1' }, b: { s4: 'n1' } }
      )
    ).toEqual({ moved: 10, graduated: 7, left: 1, incoming: { n1: 9, n2: 1 } })
  })

  it('ignores a class with no destination yet', () => {
    expect(tallyRollover([batch('a', 'Rose', { student_count: 5 })], { a: '' }, {})).toEqual({
      moved: 0,
      graduated: 0,
      left: 0,
      incoming: {},
    })
  })
})
