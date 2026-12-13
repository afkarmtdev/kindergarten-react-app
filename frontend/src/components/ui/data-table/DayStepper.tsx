import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, format, parseISO } from 'date-fns'
import { useT } from '@/hooks/useT'

interface DayStepperProps {
  /** YYYY-MM-DD */
  value: string
  onChange: (date: string) => void
  /** Latest day allowed, YYYY-MM-DD (today for records of what happened) */
  max?: string
  className?: string
}

const shift = (date: string, days: number) => format(addDays(parseISO(date), days), 'yyyy-MM-dd')

/** Toolbar day picker for one-day sheets: previous day, a date input, next day, Today */
export function DayStepper({ value, onChange, max, className = '' }: DayStepperProps) {
  const t = useT()
  const today = format(new Date(), 'yyyy-MM-dd')
  const next = shift(value, 1)
  const canNext = !max || next <= max
  const arrow =
    'w-7 h-7 shrink-0 rounded-lg inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40'
  return (
    <div
      className={`h-9 flex items-center gap-0.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-0.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange(shift(value, -1))}
        aria-label={t('dayPrevious')}
        title={t('dayPrevious')}
        className={arrow}
      >
        <ChevronLeft size={16} />
      </button>
      <input
        type="date"
        value={value}
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-label={t('date')}
        className="min-w-0 flex-1 bg-transparent text-sm font-bold text-gray-800 dark:text-gray-100 focus:outline-none dark:[color-scheme:dark] tabular-nums"
      />
      <button
        type="button"
        onClick={() => onChange(next)}
        disabled={!canNext}
        aria-label={t('dayNext')}
        title={t('dayNext')}
        className={arrow}
      >
        <ChevronRight size={16} />
      </button>
      {value !== today && (
        <button
          type="button"
          onClick={() => onChange(today)}
          className="h-6 px-2 mr-0.5 shrink-0 rounded-lg bg-wash-peach text-ink-peach text-xs font-extrabold"
        >
          {t('today')}
        </button>
      )}
    </div>
  )
}
