import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader, Plus, Search } from 'lucide-react'
import { studentsApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { inputClass } from '@/components/ui/styles'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import type { Student } from '@/types'

const MIN_CHARS = 2
const RESULTS = 6

interface StudentSearchPickerProps {
  /** Text above the search box */
  label: string
  /** Students already chosen; left out of the results */
  excludeIds?: string[]
  onPick: (student: Student) => void
  required?: boolean
  error?: string
}

/** Search box that finds active students by name and hands the picked one back */
export function StudentSearchPicker({
  label,
  excludeIds = [],
  onPick,
  required = false,
  error,
}: StudentSearchPickerProps) {
  const t = useT()
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])

  const ready = search.length >= MIN_CHARS
  const { data, isFetching } = useQuery({
    queryKey: ['students', { page: 1, limit: RESULTS, search, status: 'active', picker: true }],
    queryFn: () => studentsApi.getAll({ page: 1, limit: RESULTS, search, status: 'active' }),
    enabled: ready,
    staleTime: 30_000,
  })
  const results = (data?.data ?? []).filter((s) => !excludeIds.includes(s.id))

  return (
    <div>
      <label
        htmlFor="student_search"
        className="block text-xs font-extrabold text-gray-600 dark:text-gray-300 mb-1.5"
      >
        {label}
        {required && <span className="text-kinder-orange"> *</span>}
      </label>
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
        />
        <input
          id="student_search"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          // Enter here must not save the whole form
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
          }}
          placeholder={t('linkChildSearch')}
          autoComplete="off"
          className={`${inputClass(!!error)} pl-10 pr-10`}
        />
        {isFetching && (
          <Loader
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-gray-400 dark:text-gray-500"
          />
        )}
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-xs font-bold text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {ready && data && (
        <ul className="mt-2 rounded-xl border-2 border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800 overflow-hidden">
          {results.length === 0 ? (
            <li className="px-3.5 py-3 text-sm text-gray-500 dark:text-gray-400">
              {t('noStudentsFound')}
            </li>
          ) : (
            results.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(s)
                    setText('')
                    setSearch('')
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <AvatarCell
                      name={s.full_name}
                      photoUrl={s.photo_url}
                      subtitle={
                        <>
                          {s.class_name ?? '-'}
                          {s.parent && `, ${t('linkChildHasParent', { name: s.parent.full_name })}`}
                        </>
                      }
                    />
                  </div>
                  <Plus size={16} className="shrink-0 text-ink-peach" />
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
