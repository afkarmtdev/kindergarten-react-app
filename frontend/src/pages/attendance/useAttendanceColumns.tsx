import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { SheetNoteInput } from '@/components/ui/data-table/SheetNoteInput'
import type { Column } from '@/components/ui/data-table/types'
import type { PendingMark } from '@/store/attendanceStore'
import { SHEET_STATE, sheetState, shownNote, shownStatus, type SheetRow } from './attendanceMeta'
import { StatusMarker } from './components/StatusMarker'

interface Options {
  canEdit: boolean
  /** Names link to the student profile when the role may open it */
  profileLinks: boolean
  pending: Map<string, PendingMark>
  onChange: (row: SheetRow, change: PendingMark) => void
}

/** The register's columns: the status and note are controls in their cells. CSV writes saved values. */
export function useAttendanceColumns({
  canEdit,
  profileLinks,
  pending,
  onChange,
}: Options): Column<SheetRow>[] {
  const t = useT()

  return useMemo<Column<SheetRow>[]>(() => {
    return [
      {
        id: 'child',
        header: t('sheetChild'),
        sortKey: 'full_name',
        hideable: false,
        csv: (r) => r.student.full_name,
        cell: (r, { compact }) => (
          <AvatarCell
            name={r.student.full_name}
            photoUrl={r.student.photo_url}
            subtitle={r.student.class_name ?? undefined}
            compact={compact}
            to={profileLinks ? `/admin/students/${r.id}` : undefined}
          />
        ),
      },
      {
        id: 'class',
        header: t('class'),
        defaultHidden: true,
        csv: (r) => r.student.class_name ?? '',
        cell: (r) => (
          <span className="text-gray-700 dark:text-gray-300">{r.student.class_name ?? '-'}</span>
        ),
      },
      {
        id: 'record',
        header: t('attRecord'),
        csv: (r) => (r.record ? 'saved' : 'not marked'),
        cell: (r) => {
          const state = SHEET_STATE[sheetState(r, pending.get(r.id))]
          return <StatusChip tone={state.tone}>{t(state.label)}</StatusChip>
        },
      },
      {
        id: 'status',
        header: t('status'),
        hideable: false,
        csv: (r) => r.record?.status ?? '',
        cell: (r) => (
          <StatusMarker
            label={`${t('status')}: ${r.student.full_name}`}
            value={shownStatus(r, pending.get(r.id))}
            onChange={(status) => onChange(r, { status })}
            disabled={!canEdit}
          />
        ),
      },
      {
        id: 'note',
        header: t('printNotes'),
        width: 'min-w-[13rem]',
        csv: (r) => r.record?.notes ?? '',
        cell: (r) => {
          const status = shownStatus(r, pending.get(r.id))
          return (
            <SheetNoteInput
              className="w-full"
              maxLength={500}
              label={`${t('printNotes')}: ${r.student.full_name}`}
              placeholder={status ? t('attNotePlaceholder') : ''}
              title={status ? undefined : t('attNoteFirst')}
              value={shownNote(r, pending.get(r.id))}
              onChange={(notes) => status && onChange(r, { status, notes })}
              disabled={!canEdit || !status}
            />
          )
        },
      },
      {
        id: 'recorded',
        header: t('sheetRecordedBy'),
        defaultHidden: true,
        csv: (r) => r.record?.recorded_by ?? '',
        cell: (r) => (
          <span className="text-gray-700 dark:text-gray-300">{r.record?.recorded_by ?? '-'}</span>
        ),
      },
    ]
  }, [t, canEdit, profileLinks, pending, onChange])
}
