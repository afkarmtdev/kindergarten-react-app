import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface ParentsState {
  page: number
  search: string
  /** '' = everyone, 'yes' = portal access issued, 'no' = not yet */
  portalFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setPortalFilter: (portalFilter: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

const initialState = {
  page: 1,
  search: '',
  portalFilter: '',
  sort: 'full_name',
  order: 'asc' as 'asc' | 'desc',
}

export const useParentsStore = create<ParentsState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setPortalFilter: (portalFilter) => set({ portalFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'parents-store' }
  )
)
