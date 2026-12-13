import { Check, CircleAlert, ReceiptText } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { Bone } from '@/components/ui/Skeletons'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FEE_TYPE } from '@/pages/fees/feeStatus'
import { formatRM } from '@/pages/fees/constants'
import type { FeePlan } from '@/types'
import { feeTotal, localToday, type EnrolStepProps } from '../enrolForm'

interface FeesStepProps extends EnrolStepProps {
  plans: FeePlan[]
  loading: boolean
}

export function FeesStep({ form, errors, set, plans, loading }: FeesStepProps) {
  const t = useT()
  const pickFor = (id: string) => form.fees.find((f) => f.fee_plan_id === id)

  const toggle = (plan: FeePlan) =>
    set(
      'fees',
      pickFor(plan.id)
        ? form.fees.filter((f) => f.fee_plan_id !== plan.id)
        : [...form.fees, { fee_plan_id: plan.id, due_date: localToday() }]
    )

  const setDue = (id: string, due: string) =>
    set(
      'fees',
      form.fees.map((f) => (f.fee_plan_id === id ? { ...f, due_date: due } : f))
    )

  return (
    <FormSection id="enrol-step" title={t('enrolStepFees')} description={t('enrolFeesHelp')}>
      <div className="sm:col-span-2">
        {loading ? (
          <div className="space-y-2">
            <Bone className="h-14 rounded-2xl" />
            <Bone className="h-14 rounded-2xl" />
            <Bone className="h-14 rounded-2xl" />
          </div>
        ) : plans.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl bg-gray-50 dark:bg-gray-950 border-2 border-dashed border-gray-200 dark:border-gray-800 p-4 text-sm font-bold text-gray-500 dark:text-gray-400">
            <ReceiptText size={18} className="shrink-0" />
            {t('enrolNoPlans')}
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800 overflow-hidden">
            {plans.map((plan) => {
              const pick = pickFor(plan.id)
              const type = FEE_TYPE[plan.type]
              return (
                <div
                  key={plan.id}
                  className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3 transition-colors ${
                    pick ? 'bg-wash-peach/30' : ''
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!!pick}
                    onClick={() => toggle(plan)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`w-5 h-5 shrink-0 rounded-md border-2 inline-flex items-center justify-center transition-colors ${
                        pick
                          ? 'bg-kinder-orange border-kinder-orange text-white'
                          : 'border-gray-300 dark:border-gray-600'
                      }`}
                    >
                      {pick && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-gray-900 dark:text-gray-100 truncate">
                        {plan.name}
                      </span>
                      <span
                        className={`inline-flex mt-1 h-5 px-2 items-center rounded-full text-[11px] font-extrabold ${type.pill}`}
                      >
                        {t(type.label)}
                      </span>
                    </span>
                  </button>
                  {pick && (
                    <label className="order-last sm:order-none w-full sm:w-auto flex items-center gap-2 pl-8 sm:pl-0 text-xs font-bold text-gray-500 dark:text-gray-400">
                      {t('dueDate')}
                      <input
                        type="date"
                        value={pick.due_date}
                        onChange={(e) => setDue(plan.id, e.target.value)}
                        className={`h-8 px-2 rounded-lg border-2 ${
                          pick.due_date
                            ? 'border-gray-200 dark:border-gray-700'
                            : 'border-red-400 dark:border-red-500/70'
                        } bg-white dark:bg-gray-950 text-xs font-bold text-gray-800 dark:text-gray-100 focus:outline-none focus:border-kinder-orange dark:[color-scheme:dark]`}
                      />
                    </label>
                  )}
                  <span className="text-sm font-extrabold tabular-nums text-gray-900 dark:text-gray-100 whitespace-nowrap">
                    {formatRM(plan.amount)}
                  </span>
                </div>
              )
            })}
            <div className="flex items-center justify-between gap-3 px-3.5 py-3 bg-gray-50 dark:bg-gray-950">
              <span className="text-sm font-bold text-gray-600 dark:text-gray-300">
                {form.fees.length > 0
                  ? t('enrolFeesTicked', { n: form.fees.length })
                  : t('enrolNoFees')}
              </span>
              <span className="font-fun font-bold text-lg tabular-nums text-gray-900 dark:text-white">
                {formatRM(feeTotal(plans, form.fees))}
              </span>
            </div>
          </div>
        )}
        {errors.fees && (
          <p
            role="alert"
            className="mt-2 flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400"
          >
            <CircleAlert size={14} className="shrink-0" />
            {t(errors.fees)}
          </p>
        )}
      </div>
    </FormSection>
  )
}
