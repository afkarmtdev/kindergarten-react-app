import { useEffect, useState, type CSSProperties } from 'react'
import { Mascot } from '@/components/ui/Mascot'
import { useSettingsStore } from '@/store/settingsStore'
import { useT } from '@/hooks/useT'
import { useFadeIn } from '@/hooks/useFadeIn'

/** Crayon highlight behind each [bracketed] word, in order: blue, pink, green. */
const HIGHLIGHTS = [
  'rgba(77, 150, 255, 0.38)',
  'rgba(255, 133, 162, 0.45)',
  'rgba(107, 203, 119, 0.42)',
]

/** How long Little seed keeps its open-beak grin (saying the line) before it settles. */
const SAYING_MS = 1700

/** Once settled, Little seed looks up and across at its bubble. */
const LOOK_AT_BUBBLE = { x: 0.8, y: -0.5 }

/**
 * The school's promise, said by Little seed. Rendered inside the last band before
 * Find Us (careers, or the enquiry form when there are no openings), right before
 * that band's scallop wave: the bird hangs below this block and the wave, which
 * comes later in the DOM, paints over its lower half, so it peeks over the hill.
 *
 * The first time the block scrolls into view the bird pops up, tilts its head
 * and grins, the bubble opens from its tail and the three words get their
 * highlights one by one (index.css, "Promise speech"). Once per page load.
 */
export function PromiseSpeech() {
  const t = useT()
  const darkMode = useSettingsStore((s) => s.darkMode)
  const { ref, isVisible } = useFadeIn({ threshold: 0.6 })
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    if (!isVisible) return
    const id = window.setTimeout(() => setSettled(true), SAYING_MS)
    return () => window.clearTimeout(id)
  }, [isVisible])

  // "A [safe], [caring], [nurturing] environment": odd parts are the highlighted words.
  const parts = t('promiseLine').split(/\[(.+?)\]/)

  return (
    <div
      ref={ref}
      className="relative mt-10 md:mt-12 min-h-[10rem] md:min-h-[9rem] max-w-4xl mx-auto px-4 flex items-end justify-center gap-3 md:gap-6"
    >
      {/* Little seed's slot; the bird hangs below it, behind the band's wave */}
      <div className="relative self-stretch w-28 md:w-[168px] shrink-0" aria-hidden="true">
        <div
          className={`absolute left-0 bottom-[-100px] md:bottom-[-96px] origin-bottom lp-peek ${
            isVisible ? 'lp-peek-in' : ''
          }`}
        >
          <div className="lp-peek-nod origin-bottom">
            <Mascot
              size={168}
              className="w-28 h-28 md:w-[168px] md:h-[168px]"
              cap={darkMode ? 'nightcap' : 'none'}
              mood={settled ? 'smile' : 'grin'}
              gaze={settled ? LOOK_AT_BUBBLE : undefined}
            />
          </div>
        </div>
      </div>

      <p
        className={`lp-bubble ${
          isVisible ? 'lp-bubble-in' : ''
        } relative mb-0 md:mb-8 origin-bottom-left bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-800 rounded-[1.25rem] md:rounded-[1.6rem] px-4 py-3 md:px-7 md:py-4 font-fun font-semibold text-lg md:text-2xl lg:text-[1.7rem] leading-snug text-gray-900 dark:text-white shadow-[0_14px_28px_-20px_rgba(0,0,0,0.45)]`}
      >
        <span
          className="absolute -left-[9px] md:-left-[11px] bottom-4 md:bottom-5 w-4 h-4 md:w-5 md:h-5 rotate-45 rounded-bl bg-white dark:bg-gray-900 border-l-2 border-b-2 border-gray-200 dark:border-gray-800"
          aria-hidden="true"
        />
        {parts.map((part, i) => {
          if (i % 2 === 0) return part
          const n = (i - 1) / 2
          const style = {
            '--lp-hl': HIGHLIGHTS[n % HIGHLIGHTS.length],
            '--lp-hl-i': n,
          } as CSSProperties
          return (
            <span key={i} className="lp-hl" style={style}>
              {part}
            </span>
          )
        })}
      </p>
    </div>
  )
}
