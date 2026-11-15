import { describe, test, expect } from 'bun:test'
import { z } from 'zod'
import { sortFields, listOrderings, bulkIdsSchema } from './listQuery'

const UUID = '00000000-0000-0000-0000-0000000000a1'

describe('sortFields', () => {
  const schema = z.object(sortFields(['full_name', 'created_at']))

  test('accepts a whitelisted column and order', () => {
    expect(schema.parse({ sort: 'created_at', order: 'desc' })).toEqual({
      sort: 'created_at',
      order: 'desc',
    })
  })

  test('both fields are optional', () => {
    expect(schema.parse({})).toEqual({})
  })

  test('rejects a column that is not whitelisted', () => {
    expect(schema.safeParse({ sort: 'portal_pin_hash' }).success).toBe(false)
  })

  test('rejects an unknown order', () => {
    expect(schema.safeParse({ sort: 'full_name', order: 'sideways' }).success).toBe(false)
  })
})

describe('listOrderings', () => {
  const defaults: [string, { ascending: boolean }][] = [['full_name', { ascending: true }]]

  test('uses the defaults plus an id tie-break when no sort is given', () => {
    expect(listOrderings(undefined, undefined, defaults)).toEqual([
      ['full_name', { ascending: true }],
      ['id', { ascending: true }],
    ])
  })

  test('requested column replaces the defaults, ascending by default', () => {
    expect(listOrderings('created_at', undefined, defaults)).toEqual([
      ['created_at', { ascending: true }],
      ['id', { ascending: true }],
    ])
  })

  test('order=desc sorts descending', () => {
    expect(listOrderings('created_at', 'desc', defaults)[0]).toEqual([
      'created_at',
      { ascending: false },
    ])
  })

  test('does not add a second id ordering', () => {
    expect(listOrderings('id', 'desc', defaults)).toEqual([['id', { ascending: false }]])
  })
})

describe('bulkIdsSchema', () => {
  test('accepts 1 to 100 uuids', () => {
    expect(bulkIdsSchema.safeParse({ ids: [UUID] }).success).toBe(true)
    expect(bulkIdsSchema.safeParse({ ids: Array(100).fill(UUID) }).success).toBe(true)
  })

  test('rejects an empty list, more than 100 ids, or a non-uuid', () => {
    expect(bulkIdsSchema.safeParse({ ids: [] }).success).toBe(false)
    expect(bulkIdsSchema.safeParse({ ids: Array(101).fill(UUID) }).success).toBe(false)
    expect(bulkIdsSchema.safeParse({ ids: ['1; drop table'] }).success).toBe(false)
  })
})
