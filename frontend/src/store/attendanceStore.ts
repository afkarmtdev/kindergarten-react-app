import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { format } from 'date-fns'
import type { AttendanceRecord } from '../types'

export type AttendanceStatus = AttendanceRecord['status']

/** An unsaved mark. notes left out keeps the saved note; '' or null clears it */
export interface PendingMark {
  status: AttendanceStatus
  notes?: string | null
}

interface AttendanceState {
  /** The day on the register, local date (YYYY-MM-DD) */
  selectedDate: string
  classFilter: string
  /** '' every child, a saved status, or 'unmarked' */
  statusFilter: string
  search: string
  sort: string
  order: 'asc' | 'desc'
  page: number
  /** Unsaved marks by student id. Kept across pages, search and tabs; a new day or class drops them */
  pendingChanges: Map<string, PendingMark>
  setSelectedDate: (date: string) => void
  setClassFilter: (cls: string) => void
  setStatusFilter: (status: string) => void
  setSearch: (search: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  setPage: (page: number) => void
  /** Mark one child; a status alone keeps any note already typed */
  setPending: (studentId: string, change: PendingMark) => void
  /** The same mark for several children: Mark as on the ticked rows, or Mark the rest present */
  setPendingForMany: (studentIds: string[], change: PendingMark) => void
  dropPending: (studentIds: string[]) => void
  clearPending: () => void
  reset: () => void
}

const initialState = () => ({
  // Local date: an ISO string from toISOString() is a UTC day, a day behind before 8am in Malaysia
  selectedDate: format(new Date(), 'yyyy-MM-dd'),
  classFilter: '',
  statusFilter: '',
  search: '',
  sort: 'full_name',
  order: 'asc' as 'asc' | 'desc',
  page: 1,
  pendingChanges: new Map<string, PendingMark>(),
})

export const useAttendanceStore = create<AttendanceState>()(
  devtools(
    (set) => ({
      ...initialState(),

      setSelectedDate: (date) => set({ selectedDate: date, page: 1, pendingChanges: new Map() }),
      setClassFilter: (cls) => set({ classFilter: cls, page: 1, pendingChanges: new Map() }),
      setStatusFilter: (statusFilter) => set({ statusFilter, page: 1 }),
      setSearch: (search) => set({ search, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      setPage: (page) => set({ page }),

      setPending: (studentId, change) =>
        set((state) => {
          const next = new Map(state.pendingChanges)
          next.set(studentId, { ...next.get(studentId), ...change })
          return { pendingChanges: next }
        }),

      setPendingForMany: (studentIds, change) =>
        set((state) => {
          const next = new Map(state.pendingChanges)
          for (const id of studentIds) next.set(id, { ...next.get(id), ...change })
          return { pendingChanges: next }
        }),

      dropPending: (studentIds) =>
        set((state) => {
          const next = new Map(state.pendingChanges)
          for (const id of studentIds) next.delete(id)
          return { pendingChanges: next }
        }),

      clearPending: () => set({ pendingChanges: new Map() }),
      reset: () => set(initialState()),
    }),
    { name: 'attendance-store' }
  )
)
