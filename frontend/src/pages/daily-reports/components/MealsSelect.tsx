import { ChevronDown } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { SelectMenu } from '@/components/ui/data-table/SelectMenu'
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
  const options = [
    { value: '', label: '-' },
    ...MEALS.map((m) => ({ value: m.value, label: t(m.label) })),
  ]
  const current = options.find((o) => o.value === (value ?? ''))?.label ?? '-'
  return (
    <SelectMenu
      label={label}
      value={value ?? ''}
      options={options}
      disabled={disabled}
      onChange={(v) => onChange(MEALS.find((m) => m.value === v)?.value ?? null)}
      panelWidth={140}
      className={(open) =>
        `w-full h-8 inline-flex items-center gap-1.5 pl-2.5 pr-2 rounded-lg border-2 ${
          open ? 'border-kinder-orange' : 'border-gray-200 dark:border-gray-700'
        } bg-white dark:bg-gray-900 text-sm font-bold text-gray-800 dark:text-gray-100 cursor-pointer disabled:cursor-default disabled:opacity-70 focus:outline-none focus-visible:border-kinder-orange focus-visible:ring-4 focus-visible:ring-kinder-orange/15 ${className}`
      }
    >
      <span className="min-w-0 flex-1 truncate text-left">{current}</span>
      <ChevronDown size={14} className="shrink-0 text-gray-400 dark:text-gray-500" />
    </SelectMenu>
  )
}
