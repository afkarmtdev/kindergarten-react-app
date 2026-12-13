import type { ReactNode } from 'react'
import { Download, Loader, Trash2, X } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { bulkButton } from '@/components/ui/styles'

interface BulkBarProps {
  count: number
  /** Every row on the page is ticked and more rows match than fit on it */
  canSelectAllMatching: boolean
  allMatching: boolean
  total: number
  onSelectAllMatching: () => void
  onClear: () => void
  onExport?: () => void
  exporting?: boolean
  onDelete?: () => void
  /** Module-specific actions, e.g. Change status */
  children?: ReactNode
}

export function BulkBar({
  count,
  canSelectAllMatching,
  allMatching,
  total,
  onSelectAllMatching,
  onClear,
  onExport,
  exporting = false,
  onDelete,
  children,
}: BulkBarProps) {
  const t = useT()
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-3 bg-gray-900 dark:bg-gray-800 text-white first:rounded-t-[22px]">
      <span className="inline-flex items-center gap-2 font-extrabold text-sm">
        <span className="min-w-[24px] h-6 px-1.5 rounded-lg bg-kinder-orange text-white flex items-center justify-center text-xs tabular-nums">
          {allMatching ? total : count}
        </span>
        {t('tableSelected')}
      </span>
      {allMatching ? (
        <span className="hidden md:inline text-xs opacity-70">{t('tableAllMatching')}</span>
      ) : (
        canSelectAllMatching && (
          <button
            type="button"
            onClick={onSelectAllMatching}
            className="hidden md:inline text-xs font-extrabold underline underline-offset-2 opacity-90 hover:opacity-100"
          >
            {t('tableSelectAllMatching', { n: total })}
          </button>
        )
      )}
      <div className="ml-auto flex items-center gap-1">
        {children}
        {onExport && (
          <button type="button" onClick={onExport} disabled={exporting} className={bulkButton}>
            {exporting ? <Loader size={16} className="animate-spin" /> : <Download size={16} />}
            <span className="hidden sm:inline">{t('tableExport')}</span>
          </button>
        )}
        {onDelete && (
          <button type="button" onClick={onDelete} className={`${bulkButton} text-red-300`}>
            <Trash2 size={16} />
            <span className="hidden sm:inline">{t('tableDelete')}</span>
          </button>
        )}
        <span className="w-px h-5 bg-white/20 mx-1" />
        <button
          type="button"
          onClick={onClear}
          title={t('tableClearSelection')}
          aria-label={t('tableClearSelection')}
          className="h-9 w-9 rounded-xl inline-flex items-center justify-center hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
