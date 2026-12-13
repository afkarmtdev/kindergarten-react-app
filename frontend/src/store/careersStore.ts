import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface CareersState {
  page: number
  search: string
  /** '' all, else draft, published or closed */
  statusFilter: string
  /** '' all, else full_time, part_time, contract or internship */
  typeFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setStatusFilter: (status: string) => void
  setTypeFilter: (type: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

// Display order (newest next, added by the backend): the order the website lists them in
const initialState = {
  page: 1,
  search: '',
  statusFilter: '',
  typeFilter: '',
  sort: 'display_order',
  order: 'asc' as 'asc' | 'desc',
}

export const useCareersStore = create<CareersState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      setTypeFilter: (typeFilter) => set({ typeFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'careers-store' }
  )
)
