import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { format } from 'date-fns'
import type { DailyReport } from '../types'

export interface PendingChange {
  meals_eaten?: DailyReport['meals_eaten']
  nap_minutes?: number | null
  toilet_count?: number | null
  mood?: DailyReport['mood']
  activity_note?: string | null
  photo_url?: string | null
}

interface DailyReportsState {
  /** The day on the sheet, local date (YYYY-MM-DD) */
  selectedDate: string
  classFilter: string
  /** '' every child, 'filled' a report saved that day, 'empty' none yet */
  filledFilter: string
  search: string
  sort: string
  order: 'asc' | 'desc'
  page: number
  /** Unsaved edits by student id. Kept across pages, search and tabs; a new day or class drops them */
  pendingChanges: Map<string, PendingChange>
  setSelectedDate: (date: string) => void
  setClassFilter: (cls: string) => void
  setFilledFilter: (filled: string) => void
  setSearch: (search: string) => void
  setSort: (sort: string, order: 'asc' | 'desc') => void
  setPage: (page: number) => void
  setPendingChange: (studentId: string, change: PendingChange) => void
  /** The same change for several children, e.g. Set mood on the ticked rows */
  setPendingForMany: (studentIds: string[], change: PendingChange) => void
  /** Drop the edits of these children (after their reports are cleared) */
  dropPending: (studentIds: string[]) => void
  clearPendingChanges: () => void
  reset: () => void
}

const initialState = () => ({
  // Local date: an ISO string from toISOString() is a UTC day, a day behind before 8am in Malaysia
  selectedDate: format(new Date(), 'yyyy-MM-dd'),
  classFilter: '',
  filledFilter: '',
  search: '',
  sort: 'full_name',
  order: 'asc' as 'asc' | 'desc',
  page: 1,
  pendingChanges: new Map<string, PendingChange>(),
})

export const useDailyReportsStore = create<DailyReportsState>()(
  devtools(
    (set) => ({
      ...initialState(),

      setSelectedDate: (date) => set({ selectedDate: date, page: 1, pendingChanges: new Map() }),
      setClassFilter: (cls) => set({ classFilter: cls, page: 1, pendingChanges: new Map() }),
      setFilledFilter: (filledFilter) => set({ filledFilter, page: 1 }),
      setSearch: (search) => set({ search, page: 1 }),
      setSort: (sort, order) => set({ sort, order, page: 1 }),
      setPage: (page) => set({ page }),

      setPendingChange: (studentId, change) =>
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

      clearPendingChanges: () => set({ pendingChanges: new Map() }),
      reset: () => set(initialState()),
    }),
    { name: 'daily-reports' }
  )
)
