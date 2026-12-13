import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { StaffStatus } from '@/types'

interface PermissionsState {
  page: number
  search: string
  roleFilter: string
  statusFilter: StaffStatus | ''
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setRoleFilter: (v: string) => void
  setStatusFilter: (v: StaffStatus | '') => void
  reset: () => void
}

const initialState = {
  page: 1,
  search: '',
  roleFilter: '',
  statusFilter: '' as StaffStatus | '',
}

/** UI state for the Staff list on the Permissions page */
export const usePermissionsStore = create<PermissionsState>()(
  devtools(
    (set) => ({
      ...initialState,
      setPage: (page) => set({ page }),
      setSearch: (search) => set({ search, page: 1 }),
      setRoleFilter: (roleFilter) => set({ roleFilter, page: 1 }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      reset: () => set(initialState),
    }),
    { name: 'permissions-store' }
  )
)
