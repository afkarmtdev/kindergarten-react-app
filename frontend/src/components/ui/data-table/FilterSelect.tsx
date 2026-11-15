import { ChevronDown } from 'lucide-react'
import { toolButton } from '@/components/ui/styles'
import type { FilterOption } from './types'

interface FilterSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: FilterOption[]
  className?: string
}

/** Toolbar filter: "Class  All v" pill wrapping a native select */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  className = '',
}: FilterSelectProps) {
  return (
    <label className={`${toolButton} relative cursor-pointer pr-8 ${className}`}>
      <span className="text-gray-500 dark:text-gray-400 font-semibold">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 appearance-none bg-transparent font-bold text-gray-800 dark:text-gray-100 focus:outline-none cursor-pointer truncate"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-white dark:bg-gray-900">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
      />
    </label>
  )
}
