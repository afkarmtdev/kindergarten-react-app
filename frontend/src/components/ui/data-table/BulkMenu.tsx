import { useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { useDismiss } from '@/hooks/useDismiss'
import { bulkButton, menuPanel } from '@/components/ui/styles'
import type { FilterOption } from './types'

interface BulkMenuProps {
  icon: LucideIcon
  label: string
  options: FilterOption[]
  onSelect: (value: string) => void
}

/** Bulk-bar button that opens a list of choices, e.g. Change status */
export function BulkMenu({ icon: Icon, label, options, onSelect }: BulkMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={bulkButton}
      >
        <Icon size={16} />
        <span className="hidden sm:inline">{label}</span>
      </button>
      {open && (
        <div className={`${menuPanel} w-48`}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                setOpen(false)
                onSelect(o.value)
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
