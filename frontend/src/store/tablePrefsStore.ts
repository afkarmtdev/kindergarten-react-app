import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

export type Density = 'comfortable' | 'compact'

interface TablePrefsState {
  /** Row height, shared by every admin table */
  density: Density
  /** Column ids the user hid, per table id. Absent = the table's defaults */
  hidden: Record<string, string[]>
  /** Rows per page, per table id */
  limits: Record<string, number>
  setDensity: (density: Density) => void
  setHidden: (tableId: string, ids: string[] | null) => void
  setLimit: (tableId: string, limit: number) => void
}

export const useTablePrefsStore = create<TablePrefsState>()(
  devtools(
    persist(
      (set) => ({
        density: 'comfortable',
        hidden: {},
        limits: {},
        setDensity: (density) => set({ density }),
        setHidden: (tableId, ids) =>
          set((s) => {
            const hidden = { ...s.hidden }
            if (ids) hidden[tableId] = ids
            else delete hidden[tableId]
            return { hidden }
          }),
        setLimit: (tableId, limit) => set((s) => ({ limits: { ...s.limits, [tableId]: limit } })),
      }),
      { name: 'kinder-table-prefs' }
    ),
    { name: 'table-prefs-store' }
  )
)
