import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface StudentsState {
  page: number
  search: string
  classFilter: string
  genderFilter: string
  statusFilter: string
  sort: string
  order: 'asc' | 'desc'
  isModalOpen: boolean
  editingId: string | null
  // Actions
  setPage: (page: number) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  setSearch: (search: string) => void
  setClassFilter: (v: string) => void
  setGenderFilter: (v: string) => void
  setStatusFilter: (v: string) => void
  openModal: (id?: string) => void
  closeModal: () => void
  reset: () => void
}

const initialState = {
  page: 1,
  search: '',
  classFilter: '',
  genderFilter: '',
  statusFilter: 'active',
  sort: 'full_name',
  order: 'asc' as const,
  isModalOpen: false,
  editingId: null,
}

export const useStudentsStore = create<StudentsState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      setSearch: (search) => set({ search, page: 1 }),
      setClassFilter: (classFilter) => set({ classFilter, page: 1 }),
      setGenderFilter: (genderFilter) => set({ genderFilter, page: 1 }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      openModal: (id) => set({ isModalOpen: true, editingId: id ?? null }),
      closeModal: () => set({ isModalOpen: false, editingId: null }),
      reset: () => set(initialState),
    }),
    { name: 'students-store' }
  )
)
