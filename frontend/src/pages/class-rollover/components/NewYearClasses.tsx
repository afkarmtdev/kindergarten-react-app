import { Check, Plus } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { eyebrow, inputClass, primaryButton } from '@/components/ui/styles'
import type { ClassLevel, ClassRoom, ClassTeacherOption } from '@/types'
import type { DraftBatch } from '../rollover'

const LEVELS: ClassLevel[] = [4, 5, 6]

interface Props {
  fromYear: string
  toYear: string
  /** Batches that already exist in the new year */
  targets: ClassRoom[]
  /** This year's batches with no namesake in the new year yet */
  drafts: DraftBatch[]
  teachers: ClassTeacherOption[]
  onChange: (key: string, patch: Partial<DraftBatch>) => void
  onCreate: () => void
  creating: boolean
  canCreate: boolean
}

/** Step 1 of "Start new year": the new year's batches, copied from this year's. */
export function NewYearClasses({
  fromYear,
  toYear,
  targets,
  drafts,
  teachers,
  onChange,
  onCreate,
  creating,
  canCreate,
}: Props) {
  const t = useT()
  const included = drafts.filter((d) => d.include)
  const valid = included.every((d) => d.name.trim() !== '' && d.capacity >= 1)

  return (
    <section className="bg-white dark:bg-gray-900 rounded-3xl p-5 md:p-6 border-2 border-gray-200 dark:border-gray-800">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-2xl bg-wash-butter text-ink-butter font-fun font-bold flex items-center justify-center shrink-0">
          1
        </span>
        <div className="min-w-0">
          <h2 className="font-fun font-bold text-lg text-gray-900 dark:text-white">
            {t('rolloverStepClasses', { year: toYear })}
          </h2>
          {targets.length > 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {t('rolloverClassesReady', { n: targets.length, year: toYear })}
            </p>
          )}
        </div>
      </div>

      {targets.length > 0 && (
        <ul className="flex flex-wrap gap-2 mt-4">
          {targets.map((cls) => (
            <li
              key={cls.id}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-wash-mint text-ink-mint text-xs font-extrabold"
            >
              <Check size={13} />
              {cls.name}
              {cls.level ? ` · ${t('classLevelYears', { n: cls.level })}` : ''}
            </li>
          ))}
        </ul>
      )}

      {drafts.length > 0 && canCreate && (
        <div className="mt-5">
          {targets.length > 0 && (
            <p className={`${eyebrow} mb-1`}>{t('rolloverMissing', { year: toYear })}</p>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
            {t('rolloverStepClassesHelp', { from: fromYear })}
          </p>

          <ul className="divide-y divide-gray-100 dark:divide-gray-800 border-y border-gray-100 dark:border-gray-800">
            {drafts.map((draft) => {
              const unknownTeacher =
                draft.teacher_id !== null && !teachers.some((x) => x.id === draft.teacher_id)
              return (
                <li
                  key={draft.key}
                  className={`grid grid-cols-[auto_1fr] md:grid-cols-[auto_1.2fr_0.8fr_1.4fr_5.5rem] gap-2 md:gap-3 items-center py-3 ${
                    draft.include ? '' : 'opacity-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={draft.include}
                    onChange={(e) => onChange(draft.key, { include: e.target.checked })}
                    aria-label={t('rolloverInclude', { name: draft.name })}
                    className="w-4 h-4 accent-kinder-orange cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => onChange(draft.key, { name: e.target.value })}
                    disabled={!draft.include}
                    aria-label={t('className')}
                    className={inputClass(draft.include && draft.name.trim() === '')}
                  />
                  <select
                    value={draft.level ?? ''}
                    onChange={(e) =>
                      onChange(draft.key, {
                        level: LEVELS.find((l) => String(l) === e.target.value) ?? null,
                      })
                    }
                    disabled={!draft.include}
                    aria-label={t('classLevel')}
                    className={`${inputClass()} col-start-2 md:col-start-auto cursor-pointer`}
                  >
                    <option value="">{t('classLevelNone')}</option>
                    {LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {t('classLevelYears', { n: l })}
                      </option>
                    ))}
                  </select>
                  <select
                    value={draft.teacher_id ?? ''}
                    onChange={(e) => onChange(draft.key, { teacher_id: e.target.value || null })}
                    disabled={!draft.include}
                    aria-label={t('teacher')}
                    className={`${inputClass()} col-start-2 md:col-start-auto cursor-pointer`}
                  >
                    {/* The typed name stays available for a teacher without a login */}
                    {draft.typed_teacher && <option value="">{draft.teacher_name}</option>}
                    {unknownTeacher && draft.teacher_id && (
                      <option value={draft.teacher_id}>{draft.teacher_name}</option>
                    )}
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.full_name} ({teacher.role_name})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={draft.capacity || ''}
                    onChange={(e) =>
                      onChange(draft.key, { capacity: parseInt(e.target.value, 10) || 0 })
                    }
                    disabled={!draft.include}
                    aria-label={t('capacityLabel')}
                    className={`${inputClass(draft.include && draft.capacity < 1)} col-start-2 md:col-start-auto tabular-nums`}
                  />
                </li>
              )
            })}
          </ul>

          <button
            type="button"
            onClick={onCreate}
            disabled={creating || included.length === 0 || !valid}
            className={`${primaryButton} mt-4 w-full md:w-auto`}
          >
            <Plus size={16} />
            {creating ? t('saving2') : t('rolloverCreateClasses', { n: included.length })}
          </button>
        </div>
      )}
    </section>
  )
}
