import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface FeePlansState {
  page: number
  search: string
  typeFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setTypeFilter: (typeFilter: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

const initialState = {
  page: 1,
  search: '',
  typeFilter: '',
  sort: 'created_at',
  order: 'desc' as 'asc' | 'desc',
}

export const useFeePlansStore = create<FeePlansState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setTypeFilter: (typeFilter) => set({ typeFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'fee-plans-store' }
  )
)
