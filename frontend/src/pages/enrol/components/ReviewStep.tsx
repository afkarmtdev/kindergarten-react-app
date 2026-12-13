import type { ReactNode } from 'react'
import { Inbox, Pencil, User } from 'lucide-react'
import { ageInYears, formatShortDate } from '@/lib/utils'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { eyebrow } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { FormSection } from '@/components/ui/entry/FormSection'
import { RELATIONSHIP_LABEL } from '@/pages/parents/relationship'
import { formatRM } from '@/pages/fees/constants'
import type { ClassRoom, EnrolParentMatch, FeePlan } from '@/types'
import { feeTotal, type EnrolForm, type EnrolStep } from '../enrolForm'

interface ReviewStepProps {
  form: EnrolForm
  steps: EnrolStep[]
  onEdit: (step: EnrolStep) => void
  parentMatch: EnrolParentMatch | null
  classroom?: ClassRoom
  plans: FeePlan[]
  /** The parent who sent the enquiry, when enrolling from one */
  inquiryFrom?: string
}

export function ReviewStep({
  form,
  steps,
  onEdit,
  parentMatch,
  classroom,
  plans,
  inquiryFrom,
}: ReviewStepProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const age = ageInYears(form.date_of_birth)

  const block = (step: EnrolStep, title: string, body: ReactNode) => (
    <div className="sm:col-span-2 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-4">
      <div className="flex items-center justify-between gap-3 pb-3">
        <p className={eyebrow}>{title}</p>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-peach hover:underline"
        >
          <Pencil size={12} />
          {t('enrolChange')}
        </button>
      </div>
      {body}
    </div>
  )

  const rows = (items: [string, ReactNode][]) => (
    <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
          <dd className="font-bold text-gray-900 dark:text-gray-100 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )

  const picks = form.fees
    .map((f) => ({ pick: f, plan: plans.find((p) => p.id === f.fee_plan_id) }))
    .filter((x): x is { pick: typeof x.pick; plan: FeePlan } => Boolean(x.plan))

  return (
    <FormSection id="enrol-step" title={t('enrolStepReview')} description={t('enrolReviewHelp')}>
      {block(
        'child',
        t('enrolStepChild'),
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 shrink-0 rounded-2xl overflow-hidden bg-wash-sky text-ink-sky flex items-center justify-center">
            {form.photo_url ? (
              <img src={form.photo_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <User size={22} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {rows([
              [t('fullName'), form.full_name.trim()],
              [
                t('dateOfBirth'),
                `${formatShortDate(form.date_of_birth, lang)}${age !== null ? `, ${t('ageYearsOld', { n: age })}` : ''}`,
              ],
              [t('gender'), form.gender === 'male' ? t('boy') : t('girl')],
            ])}
          </div>
        </div>
      )}

      {block(
        'parent',
        t('enrolStepParent'),
        <>
          <div className="pb-3">
            <StatusChip tone={parentMatch ? 'mint' : 'sky'}>
              {parentMatch ? t('enrolExistingParent') : t('enrolNewParent')}
            </StatusChip>
          </div>
          {rows([
            [t('parentName'), form.parent_name.trim()],
            [t('relationship'), t(RELATIONSHIP_LABEL[form.relationship])],
            [t('emailAddress'), form.parent_email.trim().toLowerCase()],
            [t('phoneNumber'), form.parent_phone.trim()],
          ])}
        </>
      )}

      {block(
        'class',
        t('enrolStepClass'),
        classroom
          ? rows([
              [t('class'), `${classroom.name} (${classroom.academic_year})`],
              [t('teacher'), classroom.teacher_name],
              [
                t('enrolSeatsLabel'),
                <span className="inline-flex flex-wrap items-center gap-2">
                  {t('enrolSeatsAfter', {
                    n: (classroom.student_count ?? 0) + 1,
                    cap: classroom.capacity,
                  })}
                  {(classroom.student_count ?? 0) >= classroom.capacity && (
                    <StatusChip tone="butter">{t('enrolOverCapacity')}</StatusChip>
                  )}
                </span>,
              ],
            ])
          : null
      )}

      {steps.includes('fees') &&
        block(
          'fees',
          t('enrolStepFees'),
          picks.length === 0 ? (
            <p className="text-sm font-bold text-gray-500 dark:text-gray-400">{t('enrolNoFees')}</p>
          ) : (
            <ul className="text-sm divide-y divide-gray-100 dark:divide-gray-800">
              {picks.map(({ pick, plan }) => (
                <li key={plan.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block font-bold text-gray-900 dark:text-gray-100 truncate">
                      {plan.name}
                    </span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {t('enrolDueOn', { date: formatShortDate(pick.due_date, lang) })}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100">
                    {formatRM(plan.amount)}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 pt-2.5">
                <span className="font-bold text-gray-600 dark:text-gray-300">
                  {t('enrolTotal')}
                </span>
                <span className="font-fun font-bold text-lg tabular-nums text-gray-900 dark:text-white">
                  {formatRM(feeTotal(plans, form.fees))}
                </span>
              </li>
            </ul>
          )
        )}

      {inquiryFrom && (
        <p className="sm:col-span-2 flex items-center gap-2 rounded-2xl bg-wash-lavender text-ink-lavender px-4 py-3 text-xs font-bold">
          <Inbox size={16} className="shrink-0" />
          {t('enrolInquiryWillClose', { name: inquiryFrom })}
        </p>
      )}
    </FormSection>
  )
}
