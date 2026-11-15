import { useEffect, useState } from 'react'
import { useT } from '@/hooks/useT'
import { eyebrow } from '@/components/ui/styles'

export interface NavSection {
  id: string
  label: string
  /** Fields in the section that failed validation */
  issues?: number
}

// A section counts as current once its top passes this far below the sticky page header
const ACTIVE_OFFSET = 140

/** "On this page" list beside an entry form; highlights the section in view */
export function SectionNav({ sections }: { sections: NavSection[] }) {
  const t = useT()
  const ids = sections.map((s) => s.id).join(',')
  const [active, setActive] = useState(sections[0]?.id)

  useEffect(() => {
    const list = ids.split(',')
    const first = document.getElementById(list[0])
    const scroller: EventTarget = first?.closest('main') ?? window
    const update = () => {
      let current = list[0]
      for (const id of list) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= ACTIVE_OFFSET) current = id
      }
      setActive(current)
    }
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [ids])

  return (
    <nav className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-3">
      <p className={`${eyebrow} px-2 pt-1 pb-2`}>{t('entryOnThisPage')}</p>
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() =>
            document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-sm font-bold text-left transition-colors ${
            active === s.id
              ? 'bg-wash-peach text-ink-peach'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
          }`}
        >
          {s.label}
          {!!s.issues && (
            <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-extrabold text-red-600 dark:text-red-400 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {t('entryIssues', { n: s.issues })}
            </span>
          )}
        </button>
      ))}
    </nav>
  )
}
