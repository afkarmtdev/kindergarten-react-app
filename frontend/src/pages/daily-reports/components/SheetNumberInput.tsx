interface SheetNumberInputProps {
  value: number | null
  onChange: (value: number | null) => void
  max: number
  /** What it counts, for screen readers: "Nap (min): Aisyah" */
  label: string
  /** Unit after the box, e.g. min */
  unit?: string
  disabled?: boolean
}

/** A small whole-number box for the day sheet. Empty means not recorded */
export function SheetNumberInput({
  value,
  onChange,
  max,
  label,
  unit,
  disabled,
}: SheetNumberInputProps) {
  return (
    <span className="inline-flex items-center gap-1">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        value={value ?? ''}
        disabled={disabled}
        aria-label={label}
        placeholder="-"
        onChange={(e) => {
          if (e.target.value === '') return onChange(null)
          const n = Math.round(Number(e.target.value))
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(0, n)))
        }}
        className="w-14 h-8 px-2 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-bold text-gray-800 dark:text-gray-100 tabular-nums text-right disabled:opacity-70 focus:outline-none focus:border-kinder-orange focus:ring-4 focus:ring-kinder-orange/15 placeholder:text-gray-400 dark:placeholder:text-gray-500"
      />
      {unit && <span className="text-xs text-gray-500 dark:text-gray-400">{unit}</span>}
    </span>
  )
}
