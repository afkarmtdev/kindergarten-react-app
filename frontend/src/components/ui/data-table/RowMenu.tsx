import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { MoreVertical, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useFloatingPanel } from '@/hooks/useFloatingPanel'
import {
  PANEL_CHROME,
  floatingPanel,
  menuItem,
  menuItemDanger,
  rowActionButton,
} from '@/components/ui/styles'

export interface RowMenuItem {
  icon: LucideIcon
  label: string
  /** A link item; otherwise pass onClick */
  to?: string
  onClick?: () => void
  /** Red, for Delete */
  danger?: boolean
}

const ITEM_HEIGHT = 40
const PANEL_WIDTH = 232

/**
 * "More" button for a table row: a menu of labelled actions. Used for the phone list, where
 * icon-only row actions do not fit, and for rows with more actions than fit as icons.
 * The panel is rendered on the body (see useFloatingPanel), so the table's scroll box and the
 * row's hover fade never touch it.
 */
export function RowMenu({ items }: { items: RowMenuItem[] }) {
  const t = useT()
  const { anchorRef, panelRef, open, style, toggle, close } = useFloatingPanel<
    HTMLButtonElement,
    HTMLDivElement
  >({ height: items.length * ITEM_HEIGHT + PANEL_CHROME, width: PANEL_WIDTH, align: 'end' })

  if (items.length === 0) return null

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t('tableMore')}
        aria-label={t('tableMore')}
        className={`${rowActionButton} ${open ? 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100' : ''}`}
      >
        <MoreVertical size={16} />
      </button>
      {style &&
        createPortal(
          <div ref={panelRef} role="menu" style={style} className={floatingPanel}>
            {items.map((item) => {
              const Icon = item.icon
              const className = item.danger ? menuItemDanger : menuItem
              const content = (
                <>
                  <Icon size={16} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </>
              )
              return item.to ? (
                <Link
                  key={item.label}
                  to={item.to}
                  role="menuitem"
                  onClick={close}
                  className={className}
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close()
                    item.onClick?.()
                  }}
                  className={className}
                >
                  {content}
                </button>
              )
            })}
          </div>,
          document.body
        )}
    </>
  )
}
