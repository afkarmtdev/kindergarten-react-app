import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { useFloatingPanel } from '@/hooks/useFloatingPanel'
import { PANEL_CHROME, floatingPanel, menuItem } from '@/components/ui/styles'
import { StatusChip } from './StatusChip'
import type { ChipTone } from './chipTones'

export interface SelectMenuOption {
  value: string
  label: string
  /** Shows the choice as a status chip */
  tone?: ChipTone
}

interface SelectMenuProps {
  value: string
  options: SelectMenuOption[]
  onChange: (value: string) => void
  /** Names the control for screen readers; the chosen option is read after it */
  label: string
  /** Classes for the button; a function gets whether the list is open */
  className: string | ((open: boolean) => string)
  /** What the button shows: usually the chosen option and a chevron */
  children: ReactNode
  disabled?: boolean
  /** Panel width when it should be wider than the button */
  panelWidth?: number
  title?: string
}

const ITEM_HEIGHT = 40
// About eight choices before the list scrolls
const MAX_HEIGHT = 8 * ITEM_HEIGHT + PANEL_CHROME

/**
 * One choice from a short list, in the same rounded panel as every other table menu. Replaces
 * the native select, whose list the browser draws in its own style. Keyboard: arrows, Home,
 * End, Enter or Space to pick, Escape to close, a letter to jump.
 */
export function SelectMenu({
  value,
  options,
  onChange,
  label,
  className,
  children,
  disabled = false,
  panelWidth = 0,
  title,
}: SelectMenuProps) {
  const id = useId()
  const listId = `${id}-list`
  const optionId = (i: number) => `${id}-option-${i}`
  const { anchorRef, panelRef, open, style, show, close } = useFloatingPanel<
    HTMLButtonElement,
    HTMLDivElement
  >({
    height: Math.min(options.length * ITEM_HEIGHT + PANEL_CHROME, MAX_HEIGHT),
    width: panelWidth,
    align: 'start',
  })
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  )
  const [active, setActive] = useState(selectedIndex)
  const selectedLabel = options.find((o) => o.value === value)?.label ?? ''

  const openList = () => {
    setActive(selectedIndex)
    show()
  }

  const pick = (next: string) => {
    close()
    anchorRef.current?.focus()
    if (next !== value) onChange(next)
  }

  useEffect(() => {
    if (open) panelRef.current?.focus({ preventScroll: true })
  }, [open, panelRef])

  useEffect(() => {
    if (open) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
  }, [open, active]) // eslint-disable-line react-hooks/exhaustive-deps

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      openList()
    }
  }

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = options.length - 1
    if (e.key === 'ArrowDown') setActive((a) => Math.min(last, a + 1))
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1))
    else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(last)
    else if (e.key === 'Enter' || e.key === ' ') {
      if (options[active]) pick(options[active].value)
    } else if (e.key === 'Tab') {
      close()
      return
    } else if (e.key.length === 1) {
      // Jump to the next choice starting with the letter typed
      const letter = e.key.toLowerCase()
      const order = [...options.slice(active + 1), ...options.slice(0, active + 1)]
      const hit = order.find((o) => o.label.toLowerCase().startsWith(letter))
      if (hit) setActive(options.indexOf(hit))
    } else return
    e.preventDefault()
  }

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        disabled={disabled}
        onClick={open ? close : openList}
        onKeyDown={onTriggerKey}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={selectedLabel ? `${label}: ${selectedLabel}` : label}
        title={title}
        className={typeof className === 'function' ? className(open) : className}
      >
        {children}
      </button>
      {style &&
        createPortal(
          <div
            ref={panelRef}
            id={listId}
            role="listbox"
            aria-label={label}
            tabIndex={-1}
            aria-activedescendant={optionId(active)}
            onKeyDown={onListKey}
            // Rendered on the body but still inside the row in React's tree: keep clicks out of
            // a clickable row
            onClick={(e) => e.stopPropagation()}
            style={style}
            className={floatingPanel}
          >
            {options.map((o, i) => {
              const selected = o.value === value
              return (
                <div
                  key={o.value}
                  id={optionId(i)}
                  role="option"
                  aria-selected={selected}
                  onClick={() => pick(o.value)}
                  onPointerMove={() => setActive(i)}
                  className={`${menuItem} cursor-pointer ${
                    i === active ? 'bg-gray-50 dark:bg-gray-800' : ''
                  } ${selected ? 'text-gray-900 dark:text-white' : ''}`}
                >
                  <span className="flex-1 min-w-0 truncate">
                    {o.tone ? <StatusChip tone={o.tone}>{o.label}</StatusChip> : o.label}
                  </span>
                  {selected && <Check size={16} className="shrink-0 text-kinder-orange" />}
                </div>
              )
            })}
          </div>,
          document.body
        )}
    </>
  )
}
