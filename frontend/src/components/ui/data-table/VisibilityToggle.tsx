import { Eye, EyeOff } from 'lucide-react'
import { useT } from '@/hooks/useT'

interface VisibilityToggleProps {
  visible: boolean
  /** Names the record for screen readers */
  name: string
  /** Omitted when the role may not edit: a plain marker */
  onToggle?: () => void
}

/**
 * Shown on the website or not, in a table cell: a mint eye when shown, a grey crossed eye when
 * hidden. Pressing it flips the state. For any module with an `is_visible` column.
 */
export function VisibilityToggle({ visible, name, onToggle }: VisibilityToggleProps) {
  const t = useT()
  const shape = 'inline-flex w-8 h-8 items-center justify-center rounded-full transition-colors'
  const tone = visible
    ? 'bg-wash-mint text-ink-mint'
    : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
  const Icon = visible ? Eye : EyeOff
  const state = visible ? t('visibilityShown') : t('visibilityHidden')

  if (!onToggle) {
    return (
      <span className={`${shape} ${tone}`} title={state}>
        <Icon size={15} />
        <span className="sr-only">{state}</span>
      </span>
    )
  }

  const action = visible ? t('visibilityHide') : t('visibilityShow')
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={visible}
      title={`${state}. ${action}`}
      aria-label={`${action}: ${name}`}
      className={`${shape} ${tone} hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40`}
    >
      <Icon size={15} />
    </button>
  )
}
