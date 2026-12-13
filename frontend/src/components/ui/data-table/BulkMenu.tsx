import { createPortal } from 'react-dom'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { useFloatingPanel } from '@/hooks/useFloatingPanel'
import { PANEL_CHROME, bulkButton, floatingPanel, menuItem } from '@/components/ui/styles'
import { StatusChip } from './StatusChip'
import type { SelectMenuOption } from './SelectMenu'

interface BulkMenuProps {
  icon: LucideIcon
  label: string
  /** Choices; ones with a tone show as status chips */
  options: SelectMenuOption[]
  onSelect: (value: string) => void
}

const ITEM_HEIGHT = 40

/** Bulk-bar button that opens a list of choices, e.g. Change status */
export function BulkMenu({ icon: Icon, label, options, onSelect }: BulkMenuProps) {
  const { anchorRef, panelRef, open, style, toggle, close } = useFloatingPanel<
    HTMLButtonElement,
    HTMLDivElement
  >({ height: options.length * ITEM_HEIGHT + PANEL_CHROME, width: 200, align: 'end' })

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className={`${bulkButton} ${open ? 'bg-white/10' : ''}`}
      >
        <Icon size={16} />
        <span className="hidden sm:inline">{label}</span>
        <ChevronDown size={14} className="hidden sm:block opacity-70" />
      </button>
      {style &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            aria-label={label}
            style={style}
            className={floatingPanel}
          >
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  onSelect(o.value)
                }}
                className={menuItem}
              >
                {o.tone ? <StatusChip tone={o.tone}>{o.label}</StatusChip> : o.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  )
}
