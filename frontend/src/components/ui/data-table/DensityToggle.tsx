import { Rows3, Rows4, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useTablePrefsStore, type Density } from '@/store/tablePrefsStore'

export function DensityToggle() {
  const t = useT()
  const density = useTablePrefsStore((s) => s.density)
  const setDensity = useTablePrefsStore((s) => s.setDensity)

  const option = (value: Density, Icon: LucideIcon, label: string) => (
    <button
      type="button"
      onClick={() => setDensity(value)}
      title={label}
      aria-label={label}
      aria-pressed={density === value}
      className={`w-8 rounded-lg flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40 ${
        density === value
          ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white'
          : 'text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-200'
      }`}
    >
      <Icon size={16} />
    </button>
  )

  return (
    <div className="flex h-9 p-0.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
      {option('comfortable', Rows3, t('tableComfortable'))}
      {option('compact', Rows4, t('tableCompact'))}
    </div>
  )
}
