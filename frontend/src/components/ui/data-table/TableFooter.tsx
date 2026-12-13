import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { pageItems } from '@/lib/pageItems'

const DEFAULT_LIMIT_OPTIONS = [12, 25, 50, 100]

interface TableFooterProps {
  page: number
  totalPages: number
  total: number
  limit: number
  rowCount: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
  /** Rows-per-page choices; the current limit is added when it is not one of them */
  limitOptions?: number[]
}

export function TableFooter({
  page,
  totalPages,
  total,
  limit,
  rowCount,
  onPageChange,
  onLimitChange,
  limitOptions = DEFAULT_LIMIT_OPTIONS,
}: TableFooterProps) {
  const t = useT()
  const options = [...new Set([...limitOptions, limit])].sort((a, b) => a - b)
  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = (page - 1) * limit + rowCount
  const navButton =
    'w-8 h-8 rounded-lg inline-flex items-center justify-center border-2 border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 disabled:opacity-40 disabled:pointer-events-none transition-colors'

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 dark:border-gray-800 text-sm">
      <p className="text-gray-500 dark:text-gray-400">
        {t('tableShowingRange', { from, to, total })}
      </p>
      <div className="flex items-center gap-5">
        <label className="hidden lg:flex items-center gap-2 text-gray-500 dark:text-gray-400">
          {t('tableRowsPerPage')}
          <span className="relative">
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="h-8 pl-2.5 pr-7 rounded-lg border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 font-bold text-gray-800 dark:text-gray-100 appearance-none cursor-pointer focus:outline-none focus:border-kinder-orange"
            >
              {options.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
            />
          </span>
        </label>
        {totalPages > 1 && (
          <nav className="flex items-center gap-1" aria-label={t('tablePagination')}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label={t('tablePrevPage')}
              className={navButton}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="hidden md:flex items-center gap-1">
              {pageItems(page, totalPages).map((p, i) =>
                p === 'gap' ? (
                  <span key={`gap-${i}`} className="px-1 text-gray-400 dark:text-gray-500">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPageChange(p)}
                    aria-current={p === page ? 'page' : undefined}
                    className={`min-w-[32px] h-8 px-2 rounded-lg text-sm tabular-nums transition-colors ${
                      p === page
                        ? 'bg-kinder-orange text-white font-extrabold'
                        : 'font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                    }`}
                  >
                    {p}
                  </button>
                )
              )}
            </span>
            <span className="md:hidden px-2 text-xs font-bold text-gray-500 dark:text-gray-400 tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label={t('tableNextPage')}
              className={navButton}
            >
              <ChevronRight size={16} />
            </button>
          </nav>
        )}
      </div>
    </div>
  )
}
