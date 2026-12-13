import { Eraser, Undo2, UserRound } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { SheetRow } from '../reportMeta'

interface DailyReportRowActionsProps {
  row: SheetRow
  /** Omitted when there are no unsaved edits on the row */
  onUndo?: (row: SheetRow) => void
  /** Omitted when there is no saved report or the role may not delete reports */
  onClear?: (row: SheetRow) => void
  /** Shown in the phone menu when the role may open student profiles */
  profileLink: boolean
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function DailyReportRowActions({
  row,
  onUndo,
  onClear,
  profileLink,
  variant,
}: DailyReportRowActionsProps) {
  const t = useT()

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (profileLink) {
      items.push({
        icon: UserRound,
        label: t('sheetOpenProfile'),
        to: `/admin/students/${row.id}`,
      })
    }
    if (onUndo) items.push({ icon: Undo2, label: t('sheetUndo'), onClick: () => onUndo(row) })
    if (onClear) {
      items.push({
        icon: Eraser,
        label: t('reportClear'),
        onClick: () => onClear(row),
        danger: true,
      })
    }
    return items.length ? <RowMenu items={items} /> : null
  }

  return (
    <>
      {onUndo && (
        <button
          type="button"
          onClick={() => onUndo(row)}
          title={t('sheetUndo')}
          aria-label={`${t('sheetUndo')}: ${row.student.full_name}`}
          className={rowActionButton}
        >
          <Undo2 size={16} />
        </button>
      )}
      {onClear && (
        <button
          type="button"
          onClick={() => onClear(row)}
          title={t('reportClear')}
          aria-label={`${t('reportClear')}: ${row.student.full_name}`}
          className={rowDeleteButton}
        >
          <Eraser size={16} />
        </button>
      )}
    </>
  )
}
