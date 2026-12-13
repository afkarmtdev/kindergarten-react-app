import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { PendingChange } from '@/store/dailyReportsStore'
import { SHEET_STATE, sheetState, shownValue, type SheetRow } from './reportMeta'
import { MoodPicker } from './components/MoodPicker'
import { MealsSelect } from './components/MealsSelect'
import { SheetNumberInput } from './components/SheetNumberInput'
import { SheetNoteInput } from '@/components/ui/data-table/SheetNoteInput'

interface Options {
  canEdit: boolean
  /** Names link to the student profile when the role may open it */
  profileLinks: boolean
  pending: Map<string, PendingChange>
  onChange: (row: SheetRow, change: PendingChange) => void
}

/** The day sheet's columns: each report field is a control in its cell. CSV writes saved values. */
export function useDailyReportColumns({
  canEdit,
  profileLinks,
  pending,
  onChange,
}: Options): Column<SheetRow>[] {
  const t = useT()

  return useMemo<Column<SheetRow>[]>(() => {
    const off = !canEdit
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
        id: 'state',
        header: t('reportState'),
        csv: (r) => (r.report ? 'saved' : 'empty'),
        cell: (r) => {
          const state = SHEET_STATE[sheetState(r, pending.get(r.id))]
          return <StatusChip tone={state.tone}>{t(state.label)}</StatusChip>
        },
      },
      {
        id: 'mood',
        header: t('mood'),
        csv: (r) => r.report?.mood ?? '',
        cell: (r) => (
          <MoodPicker
            label={`${t('mood')}: ${r.student.full_name}`}
            value={shownValue(r, pending.get(r.id), 'mood')}
            onChange={(mood) => onChange(r, { mood })}
            disabled={off}
          />
        ),
      },
      {
        id: 'meals',
        header: t('mealsEaten'),
        csv: (r) => r.report?.meals_eaten ?? '',
        cell: (r) => (
          <MealsSelect
            className="w-28"
            label={`${t('mealsEaten')}: ${r.student.full_name}`}
            value={shownValue(r, pending.get(r.id), 'meals_eaten')}
            onChange={(meals_eaten) => onChange(r, { meals_eaten })}
            disabled={off}
          />
        ),
      },
      {
        id: 'nap',
        header: t('reportNapMin'),
        csv: (r) => r.report?.nap_minutes ?? '',
        cell: (r) => (
          <SheetNumberInput
            label={`${t('reportNapMin')}: ${r.student.full_name}`}
            max={480}
            value={shownValue(r, pending.get(r.id), 'nap_minutes')}
            onChange={(nap_minutes) => onChange(r, { nap_minutes })}
            disabled={off}
          />
        ),
      },
      {
        id: 'toilet',
        header: t('toiletCount'),
        csv: (r) => r.report?.toilet_count ?? '',
        cell: (r) => (
          <SheetNumberInput
            label={`${t('toiletCount')}: ${r.student.full_name}`}
            max={30}
            value={shownValue(r, pending.get(r.id), 'toilet_count')}
            onChange={(toilet_count) => onChange(r, { toilet_count })}
            disabled={off}
          />
        ),
      },
      {
        id: 'note',
        header: t('activityNote'),
        width: 'min-w-[14rem]',
        csv: (r) => r.report?.activity_note ?? '',
        cell: (r) => (
          <SheetNoteInput
            className="w-full"
            label={`${t('activityNote')}: ${r.student.full_name}`}
            placeholder={t('reportNotePlaceholder')}
            value={shownValue(r, pending.get(r.id), 'activity_note') ?? ''}
            onChange={(activity_note) => onChange(r, { activity_note })}
            disabled={off}
          />
        ),
      },
      {
        id: 'recorded',
        header: t('sheetRecordedBy'),
        defaultHidden: true,
        csv: (r) => r.report?.recorded_by ?? '',
        cell: (r) => (
          <span className="text-gray-700 dark:text-gray-300">{r.report?.recorded_by ?? '-'}</span>
        ),
      },
    ]
  }, [t, canEdit, profileLinks, pending, onChange])
}
