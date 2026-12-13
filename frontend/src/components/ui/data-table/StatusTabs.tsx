import type { FilterOption } from './types'

interface StatusTabsProps {
  tabs: FilterOption[]
  value: string
  onChange: (value: string) => void
  /** Total for the active tab, shown as a badge on it */
  count?: number
}

export function StatusTabs({ tabs, value, onChange, count }: StatusTabsProps) {
  return (
    <div
      role="tablist"
      className="flex items-center gap-1 px-2 border-b border-gray-200 dark:border-gray-800 overflow-x-auto"
    >
      {tabs.map((tab) => {
        const on = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(tab.value)}
            className={`relative px-3 h-12 inline-flex items-center gap-2 rounded-lg text-sm font-bold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-kinder-orange/40 ${
              on
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            {tab.label}
            {on && count !== undefined && (
              <span className="px-1.5 min-w-[22px] h-5 inline-flex items-center justify-center rounded-md text-[11px] font-extrabold tabular-nums bg-wash-peach text-ink-peach">
                {count}
              </span>
            )}
            {on && (
              <span className="absolute inset-x-3 -bottom-px h-[3px] rounded-t-full bg-kinder-orange" />
            )}
          </button>
        )
      })}
    </div>
  )
}
