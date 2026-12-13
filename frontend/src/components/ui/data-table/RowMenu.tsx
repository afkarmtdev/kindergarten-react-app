import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { MoreVertical, type LucideIcon } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton } from '@/components/ui/styles'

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
 * The panel is fixed to the viewport and rendered on the body, so the table's scroll box and
 * the row's hover fade never touch it. It closes on scroll and resize.
 */
export function RowMenu({ items }: { items: RowMenuItem[] }) {
  const t = useT()
  const [style, setStyle] = useState<CSSProperties | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const open = style !== null
  const close = useCallback(() => setStyle(null), [])

  useEffect(() => {
    if (!open) return
    // The panel is outside the button's subtree, so both count as "inside"
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (!ref.current?.contains(target) && !panel.current?.contains(target)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    // A fixed panel would stay behind when the page moves under it
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close])

  if (items.length === 0) return null

  const toggle = () => {
    if (open || !ref.current) return close()
    const box = ref.current.getBoundingClientRect()
    const height = items.length * ITEM_HEIGHT + 16
    // Open upwards when there is no room below
    const below = box.bottom + 4 + height <= window.innerHeight
    setStyle({
      top: below ? box.bottom + 4 : Math.max(8, box.top - 4 - height),
      left: Math.max(8, box.right - PANEL_WIDTH),
      width: PANEL_WIDTH,
    })
  }

  const itemClass = (danger?: boolean) =>
    `w-full h-10 flex items-center gap-2.5 px-3 rounded-lg text-sm font-bold text-left transition-colors ${
      danger
        ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
        : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
    }`

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t('tableMore')}
        aria-label={t('tableMore')}
        className={rowActionButton}
      >
        <MoreVertical size={16} />
      </button>
      {style &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            style={style}
            className="fixed z-40 bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 shadow-xl p-2"
          >
            {items.map((item) => {
              const Icon = item.icon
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
                  className={itemClass(item.danger)}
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
                  className={itemClass(item.danger)}
                >
                  {content}
                </button>
              )
            })}
          </div>,
          document.body
        )}
    </div>
  )
}
