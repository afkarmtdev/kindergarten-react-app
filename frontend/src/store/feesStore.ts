import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface FeesState {
  page: number
  search: string
  statusFilter: string
  /** YYYY-MM, or '' for every month */
  monthFilter: string
  classFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setStatusFilter: (status: string) => void
  setMonthFilter: (month: string) => void
  setClassFilter: (cls: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

const initialState = {
  page: 1,
  search: '',
  statusFilter: '',
  monthFilter: new Date().toISOString().slice(0, 7),
  classFilter: '',
  sort: 'due_date',
  order: 'desc' as 'asc' | 'desc',
}

export const useFeesStore = create<FeesState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      setMonthFilter: (monthFilter) => set({ monthFilter, page: 1 }),
      setClassFilter: (classFilter) => set({ classFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'fees-store' }
  )
)
