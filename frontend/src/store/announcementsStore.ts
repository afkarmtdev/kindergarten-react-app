import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface AnnouncementsState {
  page: number
  search: string
  categoryFilter: string
  /** '' all, 'live' still shown to families, 'expired' past its end date */
  stateFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setCategoryFilter: (category: string) => void
  setStateFilter: (state: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

// Pinned first (newest next, added by the backend): the order families see them in
const initialState = {
  page: 1,
  search: '',
  categoryFilter: '',
  stateFilter: '',
  sort: 'is_pinned',
  order: 'desc' as 'asc' | 'desc',
}

export const useAnnouncementsStore = create<AnnouncementsState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setCategoryFilter: (categoryFilter) => set({ categoryFilter, page: 1 }),
      setStateFilter: (stateFilter) => set({ stateFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'announcements-store' }
  )
)
