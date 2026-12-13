import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { PendingChange } from '@/store/dailyReportsStore'
import { SHEET_STATE, sheetState, shownValue, type SheetRow } from '../reportMeta'
import { MoodPicker } from './MoodPicker'
import { MealsSelect } from './MealsSelect'
import { SheetNumberInput } from './SheetNumberInput'
import { SheetNoteInput } from '@/components/ui/data-table/SheetNoteInput'

interface DailyReportMobileRowProps {
  row: SheetRow
  pending: PendingChange | undefined
  onChange: (change: PendingChange) => void
  canEdit: boolean
  profileLink: boolean
}

/**
 * A child's report card for phones: name and state, then the four faces, then meals, nap and
 * toilet in one line, then the note. Every control is live, so the row itself is not a link.
 */
export function DailyReportMobileRow({
  row: r,
  pending,
  onChange,
  canEdit,
  profileLink,
}: DailyReportMobileRowProps) {
  const t = useT()
  const state = SHEET_STATE[sheetState(r, pending)]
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
      <MoodPicker
        label={`${t('mood')}: ${name}`}
        value={shownValue(r, pending, 'mood')}
        onChange={(mood) => onChange({ mood })}
        disabled={!canEdit}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <MealsSelect
          className="w-28"
          label={`${t('mealsEaten')}: ${name}`}
          value={shownValue(r, pending, 'meals_eaten')}
          onChange={(meals_eaten) => onChange({ meals_eaten })}
          disabled={!canEdit}
        />
        <label className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400">
          {t('napMinutes')}
          <SheetNumberInput
            label={`${t('reportNapMin')}: ${name}`}
            max={480}
            unit="min"
            value={shownValue(r, pending, 'nap_minutes')}
            onChange={(nap_minutes) => onChange({ nap_minutes })}
            disabled={!canEdit}
          />
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400">
          {t('toiletCount')}
          <SheetNumberInput
            label={`${t('toiletCount')}: ${name}`}
            max={30}
            value={shownValue(r, pending, 'toilet_count')}
            onChange={(toilet_count) => onChange({ toilet_count })}
            disabled={!canEdit}
          />
        </label>
      </div>
      <SheetNoteInput
        className="w-full"
        label={`${t('activityNote')}: ${name}`}
        placeholder={t('reportNotePlaceholder')}
        value={shownValue(r, pending, 'activity_note') ?? ''}
        onChange={(activity_note) => onChange({ activity_note })}
        disabled={!canEdit}
      />
    </div>
  )
}
