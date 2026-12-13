import { ChevronDown } from 'lucide-react'
import { CHIP_TONES, type ChipTone } from './chipTones'
import { SelectMenu } from './SelectMenu'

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

/** A status chip that opens the shared select panel: change a row's status without leaving the table */
export function StatusSelect({ label, value, options, onChange, disabled }: StatusSelectProps) {
  const current = options.find((o) => o.value === value)
  const tone = current?.tone ?? 'gray'
  return (
    <SelectMenu
      label={label}
      value={value}
      options={options}
      onChange={onChange}
      disabled={disabled}
      panelWidth={180}
      className={(open) =>
        `inline-flex items-center gap-1.5 h-6 pl-2.5 pr-2 rounded-full text-[11px] font-extrabold whitespace-nowrap ${CHIP_TONES[tone]} cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40 ${open ? 'ring-2 ring-kinder-orange/40' : ''}`
      }
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {current?.label}
      {!disabled && <ChevronDown size={12} className="-mr-0.5" />}
    </SelectMenu>
  )
}
