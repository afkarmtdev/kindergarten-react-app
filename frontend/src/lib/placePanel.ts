/** Where a floating panel goes next to the control that opened it, in viewport pixels */
export interface PanelPlace {
  top: number
  left: number
  width: number
  maxHeight: number
}

interface PlaceOptions {
  /** The opening control's box (getBoundingClientRect) */
  anchor: { top: number; bottom: number; left: number; right: number; width: number }
  /** Height the panel wants, before it is capped to the room available */
  height: number
  /** Panel width; it is never narrower than the anchor when align is start */
  width: number
  viewport: { width: number; height: number }
  /** start: left edges line up (a select). end: right edges line up (a row menu) */
  align: 'start' | 'end'
}

const GAP = 4
const MARGIN = 8

/**
 * Below the anchor when it fits, otherwise on the side with more room, capped so it never runs
 * off screen (the panel scrolls instead). Kept inside the viewport sideways.
 */
export function placePanel({ anchor, height, width, viewport, align }: PlaceOptions): PanelPlace {
  const w = Math.min(
    align === 'start' ? Math.max(width, anchor.width) : width,
    viewport.width - MARGIN * 2
  )
  const roomBelow = viewport.height - anchor.bottom - GAP - MARGIN
  const roomAbove = anchor.top - GAP - MARGIN
  const below = height <= roomBelow || roomBelow >= roomAbove
  const maxHeight = Math.max(0, Math.min(height, below ? roomBelow : roomAbove))
  const top = below ? anchor.bottom + GAP : anchor.top - GAP - maxHeight
  const preferred = align === 'start' ? anchor.left : anchor.right - w
  const left = Math.min(Math.max(MARGIN, preferred), viewport.width - MARGIN - w)
  return { top, left, width: w, maxHeight }
}
