import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, CalendarCheck, School } from 'lucide-react'
import { classesApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useCan } from '@/hooks/useAccess'
import { useClassesStore } from '@/store/classesStore'
import { CuteLoader, EmptyState } from '@/components/ui/Skeletons'
import { primaryButton } from '@/components/ui/styles'
import { NewYearClasses } from './components/NewYearClasses'
import { ClassDestinationRow } from './components/ClassDestinationRow'
import { RolloverConfirmDialog } from './components/RolloverConfirmDialog'
import {
  buildPlans,
  missingBatches,
  suggestDestinations,
  tallyRollover,
  type DraftBatch,
  type Exceptions,
} from './rollover'

/** The API's own message for a refused request (400, 409), else the fallback. */
function apiMessage(err: unknown, fallback: string) {
  const res = (err as { response?: { status?: number; data?: { error?: unknown } } })?.response
  const message = res?.data?.error
  return (res?.status === 400 || res?.status === 409) && typeof message === 'string'
    ? message
    : fallback
}

/** /admin/classes/new-year: create next year's batches, then move every student at once. */
export function ClassRolloverPage() {
  usePageTitle('Start new year')
  const t = useT()
  const can = useCan('classes')
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // Local edits on top of what the queries suggest, so a refetch never wipes a choice
  const [draftEdits, setDraftEdits] = useState<Record<string, Partial<DraftBatch>>>({})
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [exceptions, setExceptions] = useState<Record<string, Exceptions>>({})
  const [confirming, setConfirming] = useState(false)

  const { data: years, isPending: yearsPending } = useQuery({
    queryKey: ['classes', 'years'],
    queryFn: classesApi.getYears,
  })
  const fromYear = years?.current ?? ''
  const toYear = fromYear ? String(Number(fromYear) + 1) : ''

  const sourceFilters = { year: fromYear, status: 'active', limit: 100 }
  const targetFilters = { year: toYear, status: 'active', limit: 100 }
  const { data: sourceData, isPending: sourcePending } = useQuery({
    queryKey: ['classes', sourceFilters],
    queryFn: () => classesApi.getAll(sourceFilters),
    enabled: !!fromYear,
  })
  const { data: targetData, isPending: targetPending } = useQuery({
    queryKey: ['classes', targetFilters],
    queryFn: () => classesApi.getAll(targetFilters),
    enabled: !!toYear,
  })
  const { data: teachersData } = useQuery({
    queryKey: ['classes', 'teachers'],
    queryFn: classesApi.getTeachers,
    staleTime: 60_000,
  })

  const source = useMemo(() => sourceData?.data ?? [], [sourceData])
  const targets = useMemo(() => targetData?.data ?? [], [targetData])

  const drafts = useMemo(
    () => missingBatches(source, targets).map((d) => ({ ...d, ...draftEdits[d.key] })),
    [source, targets, draftEdits]
  )

  // A chosen destination survives unless its batch has gone
  const destinations = useMemo(() => {
    const suggested = suggestDestinations(source, targets)
    const valid = new Set(['graduate', ...targets.map((cls) => cls.id)])
    const out: Record<string, string> = {}
    for (const cls of source) {
      const pick = chosen[cls.id]
      out[cls.id] =
        pick !== undefined && (pick === '' || valid.has(pick)) ? pick : suggested[cls.id]
    }
    return out
  }, [source, targets, chosen])

  const tally = useMemo(
    () => tallyRollover(source, destinations, exceptions),
    [source, destinations, exceptions]
  )
  const unassigned = source.filter((cls) => !destinations[cls.id]).length

  const createMutation = useMutation({
    mutationFn: () =>
      classesApi.copyYear({
        to_year: toYear,
        classes: drafts
          .filter((d) => d.include)
          .map((d) => ({
            name: d.name.trim(),
            level: d.level,
            teacher_id: d.teacher_id,
            teacher_name: d.teacher_name,
            capacity: d.capacity,
          })),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      toast.success(`${res.data.length} classes created for ${toYear}`)
    },
    onError: (err) => {
      toast.error(apiMessage(err, 'Failed to create classes. Please try again.'))
    },
  })

  const rolloverMutation = useMutation({
    mutationFn: () =>
      classesApi.rollover({ to_year: toYear, plans: buildPlans(source, destinations, exceptions) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['student'] })
      queryClient.invalidateQueries({ queryKey: ['school-info'] })
      // The Classes page goes back to following the (new) current year
      useClassesStore.getState().reset()
      toast.success(`${toYear} started`)
      navigate('/admin/classes')
    },
    onError: (err) => {
      setConfirming(false)
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      toast.error(apiMessage(err, 'Failed to start the new year. Please try again.'))
    },
  })

  const setException = (classId: string, studentId: string, to: string | null) =>
    setExceptions((prev) => {
      const next = { ...prev[classId] }
      if (to === null) delete next[studentId]
      else next[studentId] = to
      return { ...prev, [classId]: next }
    })

  const loading = yearsPending || sourcePending || targetPending
  const summary = t('rolloverSummary', {
    moved: tally.moved,
    graduated: tally.graduated,
    left: tally.left,
  })

  return (
    <div className="p-4 md:p-8 max-w-4xl">
      <Link
        to="/admin/classes"
        className="inline-flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-kinder-orange dark:hover:text-kinder-orange transition-colors font-semibold mb-4"
      >
        <ArrowLeft size={16} />
        {t('rolloverBack')}
      </Link>

      {loading ? (
        <CuteLoader />
      ) : (
        <>
          <h1 className="font-fun font-bold text-2xl md:text-3xl text-gray-900 dark:text-white">
            {t('rolloverTitle', { year: toYear })}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-6">
            {t('rolloverIntro', { to: toYear, from: fromYear })}
          </p>

          {source.length === 0 ? (
            <EmptyState icon={School} title={t('rolloverNoSource', { year: fromYear })} />
          ) : (
            <div className="space-y-5">
              <NewYearClasses
                fromYear={fromYear}
                toYear={toYear}
                targets={targets}
                drafts={drafts}
                teachers={teachersData?.data ?? []}
                onChange={(key, patch) =>
                  setDraftEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))
                }
                onCreate={() => createMutation.mutate()}
                creating={createMutation.isPending}
                canCreate={can.create}
              />

              <section className="bg-white dark:bg-gray-900 rounded-3xl p-5 md:p-6 border-2 border-gray-200 dark:border-gray-800">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-2xl bg-wash-lavender text-ink-lavender font-fun font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-fun font-bold text-lg text-gray-900 dark:text-white">
                      {t('rolloverStepMove', { year: fromYear })}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                      {targets.length === 0
                        ? t('rolloverNeedTargets', { year: toYear })
                        : t('rolloverStepMoveHelp')}
                    </p>
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
                  {source.map((cls) => (
                    <ClassDestinationRow
                      key={cls.id}
                      cls={cls}
                      targets={targets}
                      destination={destinations[cls.id] ?? ''}
                      onDestination={(to) => setChosen((prev) => ({ ...prev, [cls.id]: to }))}
                      exceptions={exceptions[cls.id] ?? {}}
                      onException={(studentId, to) => setException(cls.id, studentId, to)}
                    />
                  ))}
                </ul>

                {targets.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                      {t('rolloverIncoming', { year: toYear })}
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {targets.map((cls) => {
                        const seats = (cls.student_count ?? 0) + (tally.incoming[cls.id] ?? 0)
                        const over = seats > cls.capacity
                        return (
                          <li
                            key={cls.id}
                            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-extrabold tabular-nums ${
                              over
                                ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                                : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                            }`}
                          >
                            {cls.name}: {t('rolloverSeats', { n: seats, cap: cls.capacity })}
                            {over && <span>· {t('rolloverOverCapacity')}</span>}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {!loading && source.length > 0 && (
        <div className="sticky bottom-4 z-20 mt-5 bg-white dark:bg-gray-900 rounded-3xl border-2 border-gray-200 dark:border-gray-800 shadow-lg px-5 py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p
              className={`text-sm font-extrabold ${
                unassigned > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-gray-700 dark:text-gray-200'
              }`}
              aria-live="polite"
            >
              {unassigned > 0 ? t('rolloverUnassigned', { n: unassigned }) : summary}
            </p>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={unassigned > 0 || !can.edit || rolloverMutation.isPending}
              className={`${primaryButton} w-full sm:w-auto`}
            >
              <CalendarCheck size={16} />
              {t('rolloverTitle', { year: toYear })}
            </button>
          </div>
        </div>
      )}

      <RolloverConfirmDialog
        show={confirming}
        fromYear={fromYear}
        toYear={toYear}
        summary={summary}
        pending={rolloverMutation.isPending}
        onConfirm={() => rolloverMutation.mutate()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}
