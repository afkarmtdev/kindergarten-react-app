import { createPortal } from 'react-dom'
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
import { useFloatingPanel } from '@/hooks/useFloatingPanel'
import { PANEL_CHROME, floatingPanel, menuItem, secondaryButton } from '@/components/ui/styles'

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
  // Four 40px items and a divider
  const { anchorRef, panelRef, open, style, toggle, close } = useFloatingPanel<
    HTMLButtonElement,
    HTMLDivElement
  >({ height: 4 * 40 + 13 + PANEL_CHROME, width: 240, align: 'end' })
  const item = menuItem
  const pick = (run: () => void) => () => {
    close()
    run()
  }

  return (
    <div className={className}>
      <button
        ref={anchorRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`${secondaryButton} w-full`}
      >
        <FileSpreadsheet size={16} />
        {t('feeReports')}
        <ChevronDown size={14} />
      </button>
      {style &&
        createPortal(
          <div ref={panelRef} role="menu" style={style} className={floatingPanel}>
            <button
              type="button"
              role="menuitem"
              onClick={pick(onCollectionSheet)}
              className={item}
            >
              <ClipboardList size={16} />
              {t('printCollectionSheet')}
            </button>
            <button type="button" role="menuitem" onClick={pick(onMonthlyReport)} className={item}>
              <BarChart2 size={16} />
              {t('monthlyReport')}
            </button>
            <Link to="/admin/fees/annual-report" role="menuitem" onClick={close} className={item}>
              <TrendingUp size={16} />
              {t('annualReport')}
            </Link>
            <div className="my-1.5 border-t border-gray-100 dark:border-gray-800" />
            <Link to="/admin/fee-plans" role="menuitem" onClick={close} className={item}>
              <LayoutList size={16} />
              {t('feePlans')}
            </Link>
          </div>,
          document.body
        )}
    </div>
  )
}
