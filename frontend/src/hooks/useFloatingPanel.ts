import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { placePanel } from '@/lib/placePanel'

interface FloatingPanelOptions {
  /** Height the panel wants before it is capped, e.g. items x 40 + padding */
  height: number
  width: number
  align: 'start' | 'end'
}

/**
 * Open state and placement for a panel rendered on the body next to its button (a select,
 * a row menu). Fixed to the viewport, so a table's scroll box never clips it. Closes on a
 * press outside the button and panel, on Escape, when the page scrolls under it (scrolling
 * inside the panel is fine) and on resize.
 */
export function useFloatingPanel<A extends HTMLElement, P extends HTMLElement>(
  options: FloatingPanelOptions
) {
  const anchorRef = useRef<A>(null)
  const panelRef = useRef<P>(null)
  const [style, setStyle] = useState<CSSProperties | null>(null)
  const open = style !== null
  const close = useCallback(() => setStyle(null), [])

  const show = () => {
    const anchor = anchorRef.current
    if (!anchor) return
    const place = placePanel({
      anchor: anchor.getBoundingClientRect(),
      height: options.height,
      width: options.width,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      align: options.align,
    })
    setStyle(place)
  }

  useEffect(() => {
    if (!open) return
    const inside = (target: EventTarget | null) =>
      target instanceof Node &&
      Boolean(anchorRef.current?.contains(target) || panelRef.current?.contains(target))
    const onDown = (e: PointerEvent) => {
      if (!inside(e.target)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        anchorRef.current?.focus()
      }
    }
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Node && panelRef.current?.contains(e.target))) close()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close])

  return { anchorRef, panelRef, open, style, show, close, toggle: open ? close : show }
}
