import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface TestimonialsState {
  page: number
  search: string
  /** '' all, 'shown' on the website, 'hidden' kept but not shown */
  visibilityFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setVisibilityFilter: (visibility: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

// Display order (newest next, added by the backend): the order the website shows them in
const initialState = {
  page: 1,
  search: '',
  visibilityFilter: '',
  sort: 'display_order',
  order: 'asc' as 'asc' | 'desc',
}

export const useTestimonialsStore = create<TestimonialsState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setVisibilityFilter: (visibilityFilter) => set({ visibilityFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'testimonials-store' }
  )
)
