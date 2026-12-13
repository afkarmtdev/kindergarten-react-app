import { Undo2, UserRound } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { SheetRow } from '../attendanceMeta'

interface AttendanceRowActionsProps {
  row: SheetRow
  /** Omitted when the row has no unsaved mark */
  onUndo?: (row: SheetRow) => void
  /** Shown in the phone menu when the role may open student profiles */
  profileLink: boolean
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

/** A mark is never deleted, only changed, so the actions are Undo and, on phones, the profile */
export function AttendanceRowActions({
  row,
  onUndo,
  profileLink,
  variant,
}: AttendanceRowActionsProps) {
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
    return items.length ? <RowMenu items={items} /> : null
  }

  return onUndo ? (
    <button
      type="button"
      onClick={() => onUndo(row)}
      title={t('sheetUndo')}
      aria-label={`${t('sheetUndo')}: ${row.student.full_name}`}
      className={rowActionButton}
    >
      <Undo2 size={16} />
    </button>
  ) : null
}
