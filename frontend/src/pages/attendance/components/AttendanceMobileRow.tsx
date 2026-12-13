import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { SheetNoteInput } from '@/components/ui/data-table/SheetNoteInput'
import type { PendingMark } from '@/store/attendanceStore'
import { SHEET_STATE, sheetState, shownNote, shownStatus, type SheetRow } from '../attendanceMeta'
import { StatusMarker } from './StatusMarker'

interface AttendanceMobileRowProps {
  row: SheetRow
  pending: PendingMark | undefined
  onChange: (change: PendingMark) => void
  canEdit: boolean
  profileLink: boolean
}

/**
 * A child's register card for phones: name and state, the four status tiles, then the note.
 * Every control is live, so the row itself is not a link.
 */
export function AttendanceMobileRow({
  row: r,
  pending,
  onChange,
  canEdit,
  profileLink,
}: AttendanceMobileRowProps) {
  const t = useT()
  const state = SHEET_STATE[sheetState(r, pending)]
  const status = shownStatus(r, pending)
  const name = r.student.full_name
  return (
    <div className="space-y-2.5 py-0.5 min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <AvatarCell
          name={name}
          photoUrl={r.student.photo_url}
          subtitle={r.student.class_name ?? undefined}
          to={profileLink ? `/admin/students/${r.id}` : undefined}
        />
        <StatusChip tone={state.tone}>{t(state.label)}</StatusChip>
      </div>
      <StatusMarker
        layout="grid"
        label={`${t('status')}: ${name}`}
        value={status}
        onChange={(next) => onChange({ status: next })}
        disabled={!canEdit}
      />
      <SheetNoteInput
        className="w-full"
        maxLength={500}
        label={`${t('printNotes')}: ${name}`}
        placeholder={status ? t('attNotePlaceholder') : t('attNoteFirst')}
        value={shownNote(r, pending)}
        onChange={(notes) => status && onChange({ status, notes })}
        disabled={!canEdit || !status}
      />
    </div>
  )
}
