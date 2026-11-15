import { CheckboxMark } from './CheckboxMark'

interface TableCheckboxProps {
  checked: boolean
  indeterminate?: boolean
  onChange: () => void
  label: string
}

export function TableCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: TableCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onChange()
      }}
      className="flex rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/50"
    >
      <CheckboxMark checked={checked} indeterminate={indeterminate} />
    </button>
  )
}
