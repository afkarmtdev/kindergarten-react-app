import type { PaginatedResponse } from './api'

/**
 * Every row a paginated list endpoint returns for the current filters, fetched page by page.
 * Used by table export and "select all N". `maxRows` stops a runaway loop on a huge table.
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number, limit: number) => Promise<PaginatedResponse<T>>,
  { limit = 100, maxRows = 5000 }: { limit?: number; maxRows?: number } = {}
): Promise<T[]> {
  const rows: T[] = []
  for (let page = 1; ; page++) {
    const res = await fetchPage(page, limit)
    rows.push(...res.data)
    if (page >= res.meta.totalPages || res.data.length === 0 || rows.length >= maxRows) break
  }
  return rows.slice(0, maxRows)
}
