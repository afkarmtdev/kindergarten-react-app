import { Check, Minus } from 'lucide-react'

interface CheckboxMarkProps {
  checked: boolean
  indeterminate?: boolean
}

/** The visual checkbox square, for use inside a button or menu item */
export function CheckboxMark({ checked, indeterminate = false }: CheckboxMarkProps) {
  const on = checked || indeterminate
  return (
    <span
      aria-hidden
      className={`w-[18px] h-[18px] shrink-0 rounded-md border-2 inline-flex items-center justify-center transition-colors ${
        on
          ? 'bg-kinder-orange border-kinder-orange text-white'
          : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900'
      }`}
    >
      {checked ? (
        <Check size={12} strokeWidth={3.5} />
      ) : indeterminate ? (
        <Minus size={12} strokeWidth={3.5} />
      ) : null}
    </span>
  )
}
