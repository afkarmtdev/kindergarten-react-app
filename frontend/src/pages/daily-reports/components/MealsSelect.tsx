import { ChevronDown } from 'lucide-react'
import { useT } from '@/hooks/useT'
import type { DailyReport } from '@/types'
import { MEALS } from '../reportMeta'

interface MealsSelectProps {
  value: DailyReport['meals_eaten']
  onChange: (meals: DailyReport['meals_eaten']) => void
  /** Whose meals, for screen readers */
  label: string
  disabled?: boolean
  className?: string
}

/** How much of the meals a child ate, as a compact select for the sheet */
export function MealsSelect({
  value,
  onChange,
  label,
  disabled,
  className = '',
}: MealsSelectProps) {
  const t = useT()
  return (
    <div className={`relative ${className}`}>
      <select
        value={value ?? ''}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(MEALS.find((m) => m.value === e.target.value)?.value ?? null)}
        className="w-full h-8 pl-2.5 pr-7 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-bold text-gray-800 dark:text-gray-100 appearance-none cursor-pointer disabled:cursor-default disabled:opacity-70 focus:outline-none focus:border-kinder-orange"
      >
        <option value="">-</option>
        {MEALS.map((m) => (
          <option key={m.value} value={m.value}>
            {t(m.label)}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
      />
    </div>
  )
}
