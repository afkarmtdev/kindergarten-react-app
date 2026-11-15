import { z } from 'zod'

// Shared pieces for admin list endpoints: whitelisted column sorting and bulk actions.

export type SortOrder = 'asc' | 'desc'
export type Ordering = [column: string, options: { ascending: boolean }]

/**
 * Query fields for `?sort=<column>&order=asc|desc`. Spread into a route's query schema.
 * Only the listed columns are accepted, so a client can never order by an arbitrary column.
 */
export function sortFields<const C extends readonly [string, ...string[]]>(columns: C) {
  return {
    sort: z.enum(columns).optional(),
    order: z.enum(['asc', 'desc']).optional(),
  }
}

/**
 * The `.order()` calls a list query should make, in order.
 * The requested column comes first (ascending unless `order` is `desc`), otherwise the route's
 * default ordering. `id` is always appended so rows with equal sort values page stably.
 */
export function listOrderings(
  sort: string | undefined,
  order: SortOrder | undefined,
  defaults: Ordering[]
): Ordering[] {
  const base: Ordering[] = sort ? [[sort, { ascending: order !== 'desc' }]] : defaults
  return base.some(([col]) => col === 'id') ? base : [...base, ['id', { ascending: true }]]
}

/** Body of every `POST /bulk-*` endpoint: 1 to 100 record ids. */
export const bulkIdsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
})
