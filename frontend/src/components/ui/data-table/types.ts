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
  /** Backend sort column. Omit when the column cannot be sorted */
  sortKey?: string
  align?: 'left' | 'right'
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
