import { ArrowUpDown, ChevronDown } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { toolButton } from '@/components/ui/styles'
import type { Column, SortState } from './types'

interface MobileSortSelectProps<T> {
  columns: Column<T>[]
  sort: SortState
  onSort: (sort: SortState) => void
}

/** Phone stand-in for the clickable headers, which the stacked list does not show */
export function MobileSortSelect<T>({ columns, sort, onSort }: MobileSortSelectProps<T>) {
  const t = useT()
  const options = columns.flatMap((c) =>
    c.sortKey
      ? [
          { value: `${c.sortKey}:asc`, label: `${c.header}, ${t('tableAscending')}` },
          { value: `${c.sortKey}:desc`, label: `${c.header}, ${t('tableDescending')}` },
        ]
      : []
  )
  if (options.length === 0) return null

  return (
    <label className={`${toolButton} relative flex-1 pr-8 cursor-pointer`}>
      <ArrowUpDown size={16} className="shrink-0" />
      <span className="sr-only">{t('tableSortBy')}</span>
      <select
        value={`${sort.key}:${sort.order}`}
        onChange={(e) => {
          const [key, order] = e.target.value.split(':')
          onSort({ key, order: order === 'desc' ? 'desc' : 'asc' })
        }}
        className="min-w-0 flex-1 appearance-none bg-transparent font-bold text-gray-800 dark:text-gray-100 focus:outline-none cursor-pointer truncate"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-white dark:bg-gray-900">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
      />
    </label>
  )
}
