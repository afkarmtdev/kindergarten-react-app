import { useRef, useState } from 'react'
import { Columns3 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useDismiss } from '@/hooks/useDismiss'
import { eyebrow, menuPanel, toolButton } from '@/components/ui/styles'
import { CheckboxMark } from './CheckboxMark'
import type { Column } from './types'

interface ColumnsMenuProps<T> {
  columns: Column<T>[]
  hidden: Set<string>
  onToggle: (id: string) => void
  onReset: () => void
}

export function ColumnsMenu<T>({ columns, hidden, onToggle, onReset }: ColumnsMenuProps<T>) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, open, () => setOpen(false))
  const visible = columns.filter((c) => !hidden.has(c.id)).length

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`${toolButton} ${open ? 'border-kinder-orange dark:border-kinder-orange' : ''}`}
      >
        <Columns3 size={16} />
        {t('tableColumns')}
        <span className="text-gray-400 dark:text-gray-500 font-semibold tabular-nums">
          {visible}/{columns.length}
        </span>
      </button>
      {open && (
        <div className={`${menuPanel} w-60`}>
          <p className={`${eyebrow} px-2 pt-1 pb-2`}>{t('tableShowColumns')}</p>
          {columns.map((c) => {
            const locked = c.hideable === false
            return (
              <button
                key={c.id}
                type="button"
                disabled={locked}
                onClick={() => onToggle(c.id)}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-sm font-semibold text-left transition-colors ${
                  locked
                    ? 'text-gray-400 dark:text-gray-500 cursor-default'
                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <CheckboxMark checked={!hidden.has(c.id)} />
                {c.header}
                {locked && (
                  <span className="ml-auto text-[10px] font-bold">{t('tableColumnAlways')}</span>
                )}
              </button>
            )
          })}
          <div className="border-t border-gray-100 dark:border-gray-800 mt-2 pt-2 px-2 pb-1 flex justify-between items-center">
            <span className="text-[11px] text-gray-400 dark:text-gray-500">
              {t('tableColumnsSaved')}
            </span>
            <button
              type="button"
              onClick={onReset}
              className="text-xs font-extrabold text-ink-peach"
            >
              {t('tableReset')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
