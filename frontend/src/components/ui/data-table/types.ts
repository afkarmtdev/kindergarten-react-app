import type { ReactNode } from 'react'
import type { CsvValue } from '@/lib/csv'

export interface CellContext {
  compact: boolean
}

export interface Column<T> {
  /** Stable id, used to remember hidden columns */
  id: string
  header: string
  cell: (row: T, ctx: CellContext) => ReactNode
  /** Shown in the table head instead of the header text (an icon, a hint); header still names the column in menus and CSV */
  headerCell?: ReactNode
  /** Backend sort column. Omit when the column cannot be sorted */
  sortKey?: string
  align?: 'left' | 'right' | 'center'
  /** Let long text wrap (a quote, a message). Cells stay on one line otherwise */
  wrap?: boolean
  /** Tailwind width or min/max width classes for the column, e.g. 'w-24' or 'max-w-xs' */
  width?: string
  /** False for the primary column, which can never be hidden */
  hideable?: boolean
  defaultHidden?: boolean
  /** Value written to CSV export. Columns without it are left out */
  csv?: (row: T) => CsvValue
  /** Extra classes for the column's cells */
  className?: string
}

export interface SortState {
  key: string
  order: 'asc' | 'desc'
}

export interface FilterOption {
  value: string
  label: string
}
