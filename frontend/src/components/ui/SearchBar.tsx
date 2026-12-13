import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useT } from '@/hooks/useT'

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  debounceMs?: number
  /** Shorter, toolbar-sized input for data tables */
  compact?: boolean
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  debounceMs = 350,
  compact = false,
}: SearchBarProps) {
  const t = useT()
  const [local, setLocal] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (local !== value) onChange(local)
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [local, debounceMs]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLocal(value)
  }, [value])

  return (
    <div className="relative">
      <Search
        size={15}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
      />
      <input
        type="text"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        className={
          compact
            ? 'w-full h-9 pl-10 pr-9 bg-gray-50 dark:bg-gray-950 border-2 border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:border-kinder-orange dark:focus:border-kinder-orange focus:ring-4 focus:ring-kinder-orange/15 text-sm font-semibold text-gray-900 dark:text-gray-100 placeholder:font-normal placeholder-gray-400 dark:placeholder-gray-500 transition-colors'
            : 'w-full pl-10 pr-9 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-kinder-orange/50 focus:border-kinder-orange text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 transition-all'
        }
        placeholder={placeholder}
      />
      {local && (
        <button
          type="button"
          aria-label={t('tableClearSearch')}
          title={t('tableClearSearch')}
          onClick={() => {
            setLocal('')
            onChange('')
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40"
        >
          <X size={14} />
        </button>
      )}
    </div>
  )
}
