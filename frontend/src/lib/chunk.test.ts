import { describe, test, expect } from 'vitest'
import { chunk } from './chunk'

describe('chunk', () => {
  test('splits into groups of the given size, last group shorter', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  test('returns no groups for an empty list', () => {
    expect(chunk([], 100)).toEqual([])
  })
})
