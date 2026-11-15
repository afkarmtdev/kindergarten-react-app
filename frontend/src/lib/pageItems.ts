/**
 * Page buttons to show: always the first and last page, the current page and its neighbours,
 * with 'gap' where pages are skipped. 1 2 3 ... 21, or 1 ... 9 10 11 ... 21.
 */
export function pageItems(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  const start = Math.max(2, Math.min(page - 1, totalPages - 4))
  const end = Math.min(totalPages - 1, Math.max(page + 1, 5))
  const items: (number | 'gap')[] = [1]
  if (start > 2) items.push('gap')
  for (let p = start; p <= end; p++) items.push(p)
  if (end < totalPages - 1) items.push('gap')
  items.push(totalPages)
  return items
}
