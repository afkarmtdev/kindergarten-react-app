import { Check } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { eyebrow } from '@/components/ui/styles'
import { STEP_LABEL, type EnrolStep } from '../enrolForm'

interface EnrolStepRailProps {
  steps: EnrolStep[]
  current: number
  /** The furthest step reached; steps up to it can be opened again */
  reached: number
  onPick: (index: number) => void
  /** rail: numbered list beside the form on wide screens. bar: progress strip above it */
  variant: 'rail' | 'bar'
}

export function EnrolStepRail({ steps, current, reached, onPick, variant }: EnrolStepRailProps) {
  const t = useT()
  const position = t('enrolStepOf', { n: current + 1, total: steps.length })

  if (variant === 'bar') {
    return (
      <div className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 px-4 py-3">
        <p className="text-sm font-bold text-gray-800 dark:text-gray-100">
          <span className="text-gray-500 dark:text-gray-400">{position}</span>
          <span className="mx-1.5 text-gray-300 dark:text-gray-600">/</span>
          {t(STEP_LABEL[steps[current]])}
        </p>
        <div className="mt-2.5 flex gap-1.5">
          {steps.map((step, i) => (
            <button
              key={step}
              type="button"
              onClick={() => onPick(i)}
              disabled={i > reached || i === current}
              aria-label={t(STEP_LABEL[step])}
              aria-current={i === current ? 'step' : undefined}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i < current
                  ? 'bg-kinder-green'
                  : i === current
                    ? 'bg-kinder-orange'
                    : 'bg-gray-200 dark:bg-gray-700'
              }`}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <nav className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-3">
      <p className={`${eyebrow} px-2 pt-1 pb-2`}>{position}</p>
      <ol>
        {steps.map((step, i) => {
          const done = i < current
          const on = i === current
          return (
            <li key={step}>
              <button
                type="button"
                onClick={() => onPick(i)}
                disabled={i > reached || on}
                aria-current={on ? 'step' : undefined}
                className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-sm font-bold text-left transition-colors disabled:cursor-default ${
                  on
                    ? 'bg-wash-peach text-ink-peach'
                    : i <= reached
                      ? 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                      : 'text-gray-400 dark:text-gray-500'
                }`}
              >
                <span
                  className={`w-6 h-6 shrink-0 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold ${
                    done
                      ? 'bg-wash-mint text-ink-mint'
                      : on
                        ? 'bg-kinder-orange text-white'
                        : 'border-2 border-gray-200 dark:border-gray-700'
                  }`}
                >
                  {done ? <Check size={13} strokeWidth={3} /> : i + 1}
                </span>
                {t(STEP_LABEL[step])}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
