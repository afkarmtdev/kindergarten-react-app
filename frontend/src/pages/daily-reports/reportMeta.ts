import { Coffee, Frown, Meh, Smile, type LucideIcon } from 'lucide-react'
import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { DailyReport } from '@/types'
import type { PendingChange } from '@/store/dailyReportsStore'

export type Mood = NonNullable<DailyReport['mood']>
export type Meals = NonNullable<DailyReport['meals_eaten']>

/** One row of the day sheet: a child and their report for the day, if any */
export interface SheetRow {
  /** The student id, so selection and pending edits key on the child */
  id: string
  student: { id: string; full_name: string; class_name: string | null; photo_url?: string | null }
  report: DailyReport | null
}

export const MOODS: { value: Mood; icon: LucideIcon; label: TranslationKey; on: string }[] = [
  { value: 'happy', icon: Smile, label: 'moodHappy', on: 'bg-wash-mint text-ink-mint' },
  { value: 'okay', icon: Meh, label: 'moodOkay', on: 'bg-wash-butter text-ink-butter' },
  { value: 'tired', icon: Coffee, label: 'moodTired', on: 'bg-wash-peach text-ink-peach' },
  { value: 'upset', icon: Frown, label: 'moodUpset', on: 'bg-wash-blush text-ink-blush' },
]

export const MEALS: { value: Meals; label: TranslationKey }[] = [
  { value: 'all', label: 'mealsAll' },
  { value: 'most', label: 'mealsMost' },
  { value: 'some', label: 'mealsSome' },
  { value: 'none', label: 'mealsNone' },
]

export type SheetField = keyof PendingChange

/** What a cell shows: the unsaved edit if there is one, else the saved report */
export function shownValue<K extends SheetField>(
  row: SheetRow,
  pending: PendingChange | undefined,
  field: K
): NonNullable<PendingChange[K]> | null {
  if (pending && field in pending) return pending[field] ?? null
  return (row.report?.[field] as PendingChange[K] | undefined) ?? null
}

export type SheetState = 'unsaved' | 'saved' | 'empty'

export const SHEET_STATE: Record<SheetState, { label: TranslationKey; tone: ChipTone }> = {
  unsaved: { label: 'sheetUnsaved', tone: 'peach' },
  saved: { label: 'sheetSaved', tone: 'mint' },
  empty: { label: 'reportStateEmpty', tone: 'gray' },
}

export function sheetState(row: SheetRow, pending: PendingChange | undefined): SheetState {
  if (pending) return 'unsaved'
  return row.report ? 'saved' : 'empty'
}
