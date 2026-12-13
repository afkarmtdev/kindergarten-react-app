import { ArrowUpDown, ChevronDown } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { toolButton, toolButtonOpen } from '@/components/ui/styles'
import { SelectMenu } from './SelectMenu'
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
  const value = `${sort.key}:${sort.order}`
  const current = options.find((o) => o.value === value)?.label ?? ''

  return (
    <SelectMenu
      label={t('tableSortBy')}
      value={value}
      options={options}
      onChange={(next) => {
        const [key, order] = next.split(':')
        onSort({ key, order: order === 'desc' ? 'desc' : 'asc' })
      }}
      panelWidth={240}
      className={(open) => `${toolButton} ${open ? toolButtonOpen : ''} flex-1 min-w-0`}
    >
      <ArrowUpDown size={16} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate text-left font-bold text-gray-800 dark:text-gray-100">
        {current || t('tableSortBy')}
      </span>
      <ChevronDown size={14} className="shrink-0 text-gray-400 dark:text-gray-500" />
    </SelectMenu>
  )
}
