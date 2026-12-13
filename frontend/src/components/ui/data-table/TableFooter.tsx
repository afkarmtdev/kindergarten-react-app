import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { pageItems } from '@/lib/pageItems'
import { SelectMenu } from './SelectMenu'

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
    'w-8 h-8 rounded-lg inline-flex items-center justify-center border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 hover:border-gray-300 dark:hover:border-gray-600 disabled:opacity-40 disabled:pointer-events-none transition-colors focus:outline-none focus-visible:border-kinder-orange focus-visible:ring-4 focus-visible:ring-kinder-orange/15'

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 dark:border-gray-800 text-sm">
      <p className="text-gray-500 dark:text-gray-400">
        {t('tableShowingRange', { from, to, total })}
      </p>
      <div className="flex items-center gap-5">
        <div className="hidden lg:flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <span aria-hidden>{t('tableRowsPerPage')}</span>
          <SelectMenu
            label={t('tableRowsPerPage')}
            value={String(limit)}
            options={options.map((n) => ({ value: String(n), label: String(n) }))}
            onChange={(v) => onLimitChange(Number(v))}
            panelWidth={88}
            className={(open) =>
              `h-8 inline-flex items-center gap-1.5 pl-2.5 pr-2 rounded-lg border-2 ${
                open
                  ? 'border-kinder-orange'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              } bg-white dark:bg-gray-900 font-bold text-gray-800 dark:text-gray-100 tabular-nums transition-colors focus:outline-none focus-visible:border-kinder-orange focus-visible:ring-4 focus-visible:ring-kinder-orange/15`
            }
          >
            {limit}
            <ChevronDown size={14} className="text-gray-400 dark:text-gray-500" />
          </SelectMenu>
        </div>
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
                    className={`min-w-[32px] h-8 px-2 rounded-lg text-sm tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-kinder-orange/40 ${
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
