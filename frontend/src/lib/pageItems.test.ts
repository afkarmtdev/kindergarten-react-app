import { describe, test, expect } from 'vitest'
import { pageItems } from './pageItems'

describe('pageItems', () => {
  test('lists every page when there are 7 or fewer', () => {
    expect(pageItems(1, 1)).toEqual([1])
    expect(pageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  test('near the start: first pages, gap, last', () => {
    expect(pageItems(1, 21)).toEqual([1, 2, 3, 4, 5, 'gap', 21])
    expect(pageItems(3, 21)).toEqual([1, 2, 3, 4, 5, 'gap', 21])
  })

  test('in the middle: first, gap, neighbours, gap, last', () => {
    expect(pageItems(10, 21)).toEqual([1, 'gap', 9, 10, 11, 'gap', 21])
  })

  test('near the end: first, gap, last pages', () => {
    expect(pageItems(21, 21)).toEqual([1, 'gap', 17, 18, 19, 20, 21])
    expect(pageItems(19, 21)).toEqual([1, 'gap', 17, 18, 19, 20, 21])
  })

  test('returns nothing for an empty result', () => {
    expect(pageItems(1, 0)).toEqual([])
  })
})
