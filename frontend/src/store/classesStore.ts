import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface ClassesState {
  page: number
  search: string
  statusFilter: string
  /** null = follow the school's current year; '' = every year */
  yearFilter: string | null
  sort: string
  order: 'asc' | 'desc'
  isModalOpen: boolean
  editingId: string | null
  setPage: (page: number) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  setSearch: (search: string) => void
  setStatusFilter: (v: string) => void
  setYearFilter: (year: string, status: string) => void
  openModal: (id?: string) => void
  closeModal: () => void
  reset: () => void
}

const initialState = {
  page: 1,
  search: '',
  statusFilter: 'active',
  yearFilter: null as string | null,
  sort: 'name',
  order: 'asc' as 'asc' | 'desc',
  isModalOpen: false,
  editingId: null,
}

export const useClassesStore = create<ClassesState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      setSearch: (search) => set({ search, page: 1 }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      // A past year's batches are all closed, so the page picks the status with the year
      setYearFilter: (yearFilter, statusFilter) => set({ yearFilter, statusFilter, page: 1 }),
      openModal: (id) => set({ isModalOpen: true, editingId: id ?? null }),
      closeModal: () => set({ isModalOpen: false, editingId: null }),
      reset: () => set(initialState),
    }),
    { name: 'classes-store' }
  )
)
