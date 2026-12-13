import { ChevronDown } from 'lucide-react'
import { CHIP_TONES, type ChipTone } from './chipTones'

export interface StatusOption {
  value: string
  label: string
  tone: ChipTone
}

interface StatusSelectProps {
  /** Names the control for screen readers, e.g. "Status: Pn. Siti" */
  label: string
  value: string
  options: StatusOption[]
  onChange: (value: string) => void
  disabled?: boolean
}

/** A status chip that is also a native select: change a row's status without leaving the table */
export function StatusSelect({ label, value, options, onChange, disabled }: StatusSelectProps) {
  const tone = options.find((o) => o.value === value)?.tone ?? 'gray'
  return (
    <span
      className={`relative inline-flex items-center h-6 rounded-full text-[11px] font-extrabold ${CHIP_TONES[tone]}`}
    >
      <span className="absolute left-2.5 w-1.5 h-1.5 rounded-full bg-current pointer-events-none" />
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-6 pl-[22px] pr-6 rounded-full appearance-none bg-transparent font-extrabold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40 disabled:cursor-default"
      >
        {options.map((o) => (
          <option
            key={o.value}
            value={o.value}
            className="bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100"
          >
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={12} className="absolute right-2 pointer-events-none" />
    </span>
  )
}
