interface SheetNoteInputProps {
  value: string
  onChange: (value: string | null) => void
  label: string
  placeholder?: string
  disabled?: boolean
  /** Longest note the API takes: 1000 for daily reports, 500 for attendance */
  maxLength?: number
  /** Shown on hover, e.g. why the box is disabled */
  title?: string
  className?: string
}

/** One-line note for a day sheet (daily reports, attendance); an empty box clears the note */
export function SheetNoteInput({
  value,
  onChange,
  label,
  placeholder,
  disabled,
  maxLength = 1000,
  title,
  className = '',
}: SheetNoteInputProps) {
  return (
    <input
      type="text"
      maxLength={maxLength}
      value={value}
      disabled={disabled}
      aria-label={label}
      placeholder={placeholder}
      title={title ?? (value || undefined)}
      onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
      className={`h-8 px-2.5 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-800 dark:text-gray-100 disabled:opacity-70 focus:outline-none focus:border-kinder-orange focus:ring-4 focus:ring-kinder-orange/15 placeholder:text-gray-400 dark:placeholder:text-gray-500 ${className}`}
    />
  )
}
