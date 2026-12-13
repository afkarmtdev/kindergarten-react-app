import { ChevronDown } from 'lucide-react'
import { toolButton, toolButtonOpen } from '@/components/ui/styles'
import { SelectMenu } from './SelectMenu'
import type { FilterOption } from './types'

interface FilterSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: FilterOption[]
  className?: string
}

/** Toolbar filter: "Class  All v" pill that opens the shared select panel */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  className = '',
}: FilterSelectProps) {
  const current = options.find((o) => o.value === value)?.label ?? ''
  return (
    <SelectMenu
      label={label}
      value={value}
      options={options}
      onChange={onChange}
      panelWidth={200}
      className={(open) => `${toolButton} ${open ? toolButtonOpen : ''} min-w-0 ${className}`}
    >
      <span className="text-gray-500 dark:text-gray-400 font-semibold">{label}</span>
      <span className="min-w-0 flex-1 truncate text-left font-bold text-gray-800 dark:text-gray-100">
        {current}
      </span>
      <ChevronDown size={14} className="shrink-0 text-gray-400 dark:text-gray-500" />
    </SelectMenu>
  )
}
