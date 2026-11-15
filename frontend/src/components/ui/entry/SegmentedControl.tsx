import type { FilterOption } from '@/components/ui/data-table/types'

interface SegmentedControlProps {
  label: string
  options: FilterOption[]
  value: string
  onChange: (value: string) => void
  invalid?: boolean
}

/** Pick one of a few options, e.g. gender or status */
export function SegmentedControl({
  label,
  options,
  value,
  onChange,
  invalid = false,
}: SegmentedControlProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex h-10 p-1 rounded-xl border-2 ${
        invalid ? 'border-red-400 dark:border-red-500/70' : 'border-gray-200 dark:border-gray-700'
      } bg-gray-50 dark:bg-gray-950`}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex-1 px-3 rounded-lg text-sm font-bold transition-colors ${
              on
                ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-1 ring-gray-200 dark:ring-gray-700'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
