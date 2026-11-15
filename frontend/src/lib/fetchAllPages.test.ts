import { describe, test, expect, vi } from 'vitest'
import { fetchAllPages } from './fetchAllPages'

const pageOf = (ids: number[], totalPages: number) => ({
  data: ids,
  meta: { total: 0, page: 1, limit: 2, totalPages },
})

describe('fetchAllPages', () => {
  test('walks every page in order', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(pageOf([1, 2], 3))
      .mockResolvedValueOnce(pageOf([3, 4], 3))
      .mockResolvedValueOnce(pageOf([5], 3))
    expect(await fetchAllPages(fetchPage, { limit: 2 })).toEqual([1, 2, 3, 4, 5])
    expect(fetchPage).toHaveBeenNthCalledWith(3, 3, 2)
  })

  test('stops on an empty page even if totalPages says more', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(pageOf([1], 9))
      .mockResolvedValueOnce(pageOf([], 9))
    expect(await fetchAllPages(fetchPage)).toEqual([1])
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  test('caps the result at maxRows', async () => {
    const fetchPage = vi.fn().mockResolvedValue(pageOf([1, 2], 100))
    expect(await fetchAllPages(fetchPage, { limit: 2, maxRows: 3 })).toEqual([1, 2, 1])
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })
})
