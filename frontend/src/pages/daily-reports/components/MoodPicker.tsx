import { useT } from '@/hooks/useT'
import type { DailyReport } from '@/types'
import { MOODS } from '../reportMeta'

interface MoodPickerProps {
  value: DailyReport['mood']
  onChange: (mood: DailyReport['mood']) => void
  /** Whose mood, for screen readers: "Mood: Aisyah" */
  label: string
  disabled?: boolean
}

/** Four mood faces; tap the picked one again to clear it */
export function MoodPicker({ value, onChange, label, disabled = false }: MoodPickerProps) {
  const t = useT()
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5">
      {MOODS.map(({ value: mood, icon: Icon, label: moodLabel, on }) => {
        const picked = value === mood
        return (
          <button
            key={mood}
            type="button"
            role="radio"
            aria-checked={picked}
            disabled={disabled}
            onClick={() => onChange(picked ? null : mood)}
            title={t(moodLabel)}
            aria-label={t(moodLabel)}
            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors disabled:cursor-default ${
              picked
                ? on
                : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:hover:bg-transparent'
            }`}
          >
            <Icon size={17} strokeWidth={picked ? 2.4 : 2} />
          </button>
        )
      })}
    </div>
  )
}
