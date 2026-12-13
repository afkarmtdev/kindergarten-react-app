import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import type { Column, SortState } from './types'

interface SortableHeaderProps<T> {
  column: Column<T>
  sort?: SortState
  onSort?: (sort: SortState) => void
}

export function SortableHeader<T>({ column, sort, onSort }: SortableHeaderProps<T>) {
  const align =
    column.align === 'right'
      ? 'text-right'
      : column.align === 'center'
        ? 'text-center'
        : 'text-left'
  const label = column.headerCell ?? column.header
  const base = `px-3 h-10 ${align} ${column.width ?? ''} text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 whitespace-nowrap`
  const key = column.sortKey

  if (!key || !onSort) {
    return (
      <th scope="col" className={base}>
        {label}
      </th>
    )
  }

  const order = sort && sort.key === key ? sort.order : undefined
  const active = order !== undefined
  const Icon = order === 'asc' ? ArrowUp : order === 'desc' ? ArrowDown : ChevronsUpDown

  return (
    <th
      scope="col"
      className={base}
      aria-sort={order === 'asc' ? 'ascending' : order === 'desc' ? 'descending' : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort({ key, order: order === 'asc' ? 'desc' : 'asc' })}
        className={`inline-flex items-center gap-1 rounded uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40 ${
          active ? 'text-ink-peach' : 'hover:text-gray-800 dark:hover:text-gray-200'
        }`}
      >
        {label}
        <Icon size={12} className={active ? '' : 'opacity-50'} />
      </button>
    </th>
  )
}
