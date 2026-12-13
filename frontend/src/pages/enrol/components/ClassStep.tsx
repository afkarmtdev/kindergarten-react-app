import { CircleAlert, School } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { Bone } from '@/components/ui/Skeletons'
import { eyebrow } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { FormSection } from '@/components/ui/entry/FormSection'
import type { ClassRoom } from '@/types'
import { ageDuringYear, type EnrolStepProps } from '../enrolForm'

interface ClassStepProps extends EnrolStepProps {
  /** Open batches of the running year and later ones */
  classes: ClassRoom[]
  loading: boolean
}

export function ClassStep({ form, errors, set, classes, loading }: ClassStepProps) {
  const t = useT()
  const years = [...new Set(classes.map((c) => c.academic_year))]
  const picked = classes.find((c) => c.id === form.class_id)
  const pickedFull = picked ? (picked.student_count ?? 0) >= picked.capacity : false

  return (
    <FormSection id="enrol-step" title={t('enrolStepClass')} description={t('enrolClassHelp')}>
      <div className="sm:col-span-2 space-y-5" role="radiogroup" aria-label={t('class')}>
        {loading ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <Bone className="h-28 rounded-2xl" />
            <Bone className="h-28 rounded-2xl" />
          </div>
        ) : classes.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl bg-gray-50 dark:bg-gray-950 border-2 border-dashed border-gray-200 dark:border-gray-800 p-4 text-sm font-bold text-gray-500 dark:text-gray-400">
            <School size={18} className="shrink-0" />
            {t('enrolNoClasses')}
          </div>
        ) : (
          years.map((year) => {
            const age = ageDuringYear(form.date_of_birth, year)
            return (
              <div key={year}>
                <p className={`${eyebrow} pb-2`}>
                  {t('classYearGroup', { year })}
                  {age !== null && (
                    <span className="ml-2 normal-case tracking-normal font-bold text-gray-400 dark:text-gray-500">
                      {t('enrolTurnsAge', { n: age, year })}
                    </span>
                  )}
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {classes
                    .filter((c) => c.academic_year === year)
                    .map((c) => {
                      const taken = c.student_count ?? 0
                      const full = taken >= c.capacity
                      const on = c.id === form.class_id
                      const fits = c.level != null && age === c.level
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => set('class_id', c.id)}
                          className={`flex flex-col text-left rounded-2xl border-2 p-4 transition-colors ${
                            on
                              ? 'border-kinder-orange bg-wash-peach/40 ring-4 ring-kinder-orange/15'
                              : errors.class_id
                                ? 'border-red-300 dark:border-red-500/60 hover:border-red-400'
                                : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                          }`}
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block font-fun font-bold text-lg text-gray-900 dark:text-white truncate">
                                {c.name}
                              </span>
                              <span className="block text-xs font-bold text-gray-500 dark:text-gray-400 truncate">
                                {c.teacher_name}
                              </span>
                            </span>
                            <span
                              className={`mt-1 w-4 h-4 shrink-0 rounded-full border-2 ${
                                on
                                  ? 'border-kinder-orange bg-kinder-orange shadow-[inset_0_0_0_2px_white] dark:shadow-[inset_0_0_0_2px_rgb(17,24,39)]'
                                  : 'border-gray-300 dark:border-gray-600'
                              }`}
                            />
                          </span>
                          <span className="mt-3 flex items-center gap-2">
                            <span className="h-1.5 flex-1 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                              <span
                                className={`block h-full rounded-full ${full ? 'bg-kinder-yellow' : 'bg-kinder-green'}`}
                                style={{
                                  width: `${Math.min(100, (taken / Math.max(1, c.capacity)) * 100)}%`,
                                }}
                              />
                            </span>
                            <span className="text-xs font-bold tabular-nums text-gray-600 dark:text-gray-300 whitespace-nowrap">
                              {t('enrolSeats', { n: taken, cap: c.capacity })}
                            </span>
                          </span>
                          <span className="mt-2.5 flex flex-wrap gap-1.5">
                            {c.level != null && (
                              <StatusChip tone="sky">
                                {t('classLevelYears', { n: c.level })}
                              </StatusChip>
                            )}
                            {fits && <StatusChip tone="mint">{t('enrolAgeFits')}</StatusChip>}
                            {full && <StatusChip tone="butter">{t('enrolClassFull')}</StatusChip>}
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>
            )
          })
        )}

        {errors.class_id ? (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400"
          >
            <CircleAlert size={14} className="shrink-0" />
            {t(errors.class_id)}
          </p>
        ) : (
          pickedFull && (
            <p className="flex items-center gap-1.5 text-xs font-bold text-ink-butter">
              <CircleAlert size={14} className="shrink-0" />
              {t('enrolFullWarn')}
            </p>
          )
        )}
      </div>
    </FormSection>
  )
}
