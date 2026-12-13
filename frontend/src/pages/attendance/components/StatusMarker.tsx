import { useT } from '@/hooks/useT'
import { STATUSES, type Status } from '../attendanceMeta'

interface StatusMarkerProps {
  value: Status | null
  onChange: (status: Status) => void
  /** Whose mark, for screen readers: "Status: Aisyah" */
  label: string
  disabled?: boolean
  /** row: four pills in a line, for the table. grid: four tiles across a phone card */
  layout?: 'row' | 'grid'
}

/** Present, Absent, Late, Excused: one tap marks the child. There is no unmark, only another status */
export function StatusMarker({
  value,
  onChange,
  label,
  disabled = false,
  layout = 'row',
}: StatusMarkerProps) {
  const t = useT()
  const grid = layout === 'grid'
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={grid ? 'grid grid-cols-4 gap-1.5' : 'inline-flex gap-1'}
    >
      {STATUSES.map(({ value: status, icon: Icon, label: statusLabel, on }) => {
        const picked = value === status
        return (
          <button
            key={status}
            type="button"
            role="radio"
            aria-checked={picked}
            disabled={disabled}
            onClick={() => onChange(status)}
            className={`inline-flex items-center justify-center rounded-xl border-2 font-extrabold transition-colors disabled:cursor-default ${
              grid ? 'h-12 flex-col gap-0.5 text-[11px]' : 'h-8 gap-1 px-2.5 text-xs'
            } ${
              picked
                ? `${on} border-transparent`
                : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600 hover:text-gray-800 dark:hover:text-gray-100 disabled:hover:border-gray-200 dark:disabled:hover:border-gray-700 disabled:hover:text-gray-500 dark:disabled:hover:text-gray-400'
            }`}
          >
            <Icon size={grid ? 16 : 13} strokeWidth={picked ? 2.6 : 2.2} />
            {t(statusLabel)}
          </button>
        )
      })}
    </div>
  )
}
