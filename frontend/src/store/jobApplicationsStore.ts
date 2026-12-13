import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface JobApplicationsState {
  page: number
  search: string
  /** '' all, else new, reviewed, interviewed, hired or rejected */
  statusFilter: string
  /** '' all postings, else a posting id (set from ?posting_id= when opened from a posting) */
  postingFilter: string
  sort: string
  order: 'asc' | 'desc'
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setStatusFilter: (status: string) => void
  setPostingFilter: (postingId: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  reset: () => void
}

// Newest first
const initialState = {
  page: 1,
  search: '',
  statusFilter: '',
  postingFilter: '',
  sort: 'created_at',
  order: 'desc' as 'asc' | 'desc',
}

export const useJobApplicationsStore = create<JobApplicationsState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      setPostingFilter: (postingFilter) => set({ postingFilter, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'job-applications-store' }
  )
)
