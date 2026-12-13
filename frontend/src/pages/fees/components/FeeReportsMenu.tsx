import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart2,
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  LayoutList,
  TrendingUp,
} from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useDismiss } from '@/hooks/useDismiss'
import { secondaryButton } from '@/components/ui/styles'

interface FeeReportsMenuProps {
  onCollectionSheet: () => void
  onMonthlyReport: () => void
  className?: string
}

/** Header button for the fee documents (class sheet, monthly and annual reports) and Fee plans */
export function FeeReportsMenu({
  onCollectionSheet,
  onMonthlyReport,
  className = '',
}: FeeReportsMenuProps) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))

  const item =
    'w-full h-10 flex items-center gap-2.5 px-3 rounded-lg text-sm font-bold text-left text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors'
  const pick = (run: () => void) => () => {
    setOpen(false)
    run()
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`${secondaryButton} w-full`}
      >
        <FileSpreadsheet size={16} />
        {t('feeReports')}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 md:left-auto md:right-0 top-12 z-30 w-60 bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 shadow-xl p-2"
        >
          <button type="button" role="menuitem" onClick={pick(onCollectionSheet)} className={item}>
            <ClipboardList size={16} />
            {t('printCollectionSheet')}
          </button>
          <button type="button" role="menuitem" onClick={pick(onMonthlyReport)} className={item}>
            <BarChart2 size={16} />
            {t('monthlyReport')}
          </button>
          <Link to="/admin/fees/annual-report" role="menuitem" className={item}>
            <TrendingUp size={16} />
            {t('annualReport')}
          </Link>
          <div className="my-1.5 border-t border-gray-100 dark:border-gray-800" />
          <Link to="/admin/fee-plans" role="menuitem" className={item}>
            <LayoutList size={16} />
            {t('feePlans')}
          </Link>
        </div>
      )}
    </div>
  )
}
