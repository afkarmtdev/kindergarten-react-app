import { useId, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Users } from 'lucide-react'
import { studentsApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { inputClass } from '@/components/ui/styles'
import type { ClassRoom } from '@/types'
import { GRADUATE, LEAVE, type Exceptions } from '../rollover'

interface Props {
  cls: ClassRoom
  /** Batches of the new year */
  targets: ClassRoom[]
  /** '' until one is chosen */
  destination: string
  onDestination: (to: string) => void
  exceptions: Exceptions
  /** to = null puts the student back with the class */
  onException: (studentId: string, to: string | null) => void
}

/** One closing batch in step 2 of "Start new year": where it goes, and who does not follow. */
export function ClassDestinationRow({
  cls,
  targets,
  destination,
  onDestination,
  exceptions,
  onException,
}: Props) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const selectId = useId()
  const panelId = useId()
  const count = cls.student_count ?? 0
  const exceptionCount = Object.values(exceptions).filter((to) => to !== destination).length

  const { data, isLoading } = useQuery({
    queryKey: ['students', { class_id: cls.id, status: 'active', limit: 100, sort: 'full_name' }],
    queryFn: () =>
      studentsApi.getAll({ class_id: cls.id, status: 'active', limit: 100, sort: 'full_name' }),
    enabled: open,
  })
  const students = data?.data ?? []

  const targetOptions = targets.map((target) => (
    <option key={target.id} value={target.id}>
      {target.name}
      {target.level ? ` · ${t('classLevelYears', { n: target.level })}` : ''}
    </option>
  ))

  return (
    <li className="py-4">
      <div className="grid gap-3 md:grid-cols-[1fr_16rem] md:items-center">
        <div className="min-w-0">
          <p className="font-extrabold text-gray-900 dark:text-white truncate">
            {cls.name}
            {cls.level ? (
              <span className="ml-2 text-xs font-bold text-ink-sky bg-wash-sky px-2 py-0.5 rounded-full align-middle">
                {t('classLevelYears', { n: cls.level })}
              </span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            disabled={count === 0}
            aria-expanded={open}
            aria-controls={panelId}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-ink-peach disabled:hover:text-gray-500 dark:disabled:hover:text-gray-400 transition-colors"
          >
            <Users size={13} />
            {t('students_count', { n: count })}
            {exceptionCount > 0 && (
              <span className="text-ink-peach">
                · {t('rolloverExceptions', { n: exceptionCount })}
              </span>
            )}
            {count > 0 && (
              <ChevronDown
                size={14}
                className={`transition-transform ${open ? 'rotate-180' : ''}`}
              />
            )}
          </button>
        </div>

        <div>
          <label htmlFor={selectId} className="sr-only">
            {t('rolloverDestination')}: {cls.name}
          </label>
          <select
            id={selectId}
            value={destination}
            onChange={(e) => onDestination(e.target.value)}
            className={`${inputClass(destination === '')} cursor-pointer`}
          >
            <option value="">{t('rolloverChoose')}</option>
            {targetOptions}
            <option value={GRADUATE}>{t('rolloverGraduate')}</option>
          </select>
        </div>
      </div>

      {open && (
        <div
          id={panelId}
          className="mt-3 rounded-2xl bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 p-3"
        >
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: Math.min(count, 4) }).map((_, i) => (
                <div key={i} className="h-10 rounded-xl animate-shimmer" />
              ))}
            </div>
          ) : students.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 px-1 py-2">
              {t('rolloverNoStudents')}
            </p>
          ) : (
            <ul className="space-y-2">
              {students.map((student) => {
                const to = exceptions[student.id] ?? ''
                const differs = to !== '' && to !== destination
                return (
                  <li
                    key={student.id}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-2 sm:items-center"
                  >
                    <span
                      className={`text-sm truncate ${
                        differs
                          ? 'font-extrabold text-ink-peach'
                          : 'font-semibold text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {student.full_name}
                    </span>
                    <select
                      value={to}
                      onChange={(e) => onException(student.id, e.target.value || null)}
                      aria-label={`${t('rolloverDestination')}: ${student.full_name}`}
                      className={`${inputClass()} cursor-pointer`}
                    >
                      <option value="">{t('rolloverSameAsClass')}</option>
                      {targetOptions}
                      <option value={GRADUATE}>{t('rolloverGraduate')}</option>
                      <option value={LEAVE}>{t('rolloverLeave')}</option>
                    </select>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}
