import { createPortal } from 'react-dom'
import { Columns3 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useFloatingPanel } from '@/hooks/useFloatingPanel'
import {
  PANEL_CHROME,
  eyebrow,
  floatingPanel,
  toolButton,
  toolButtonOpen,
} from '@/components/ui/styles'
import { CheckboxMark } from './CheckboxMark'
import type { Column } from './types'

interface ColumnsMenuProps<T> {
  columns: Column<T>[]
  hidden: Set<string>
  onToggle: (id: string) => void
  onReset: () => void
}

// Heading, one 36px row per column, the saved note and Reset
const panelHeight = (n: number) => 32 + n * 36 + 52 + PANEL_CHROME

export function ColumnsMenu<T>({ columns, hidden, onToggle, onReset }: ColumnsMenuProps<T>) {
  const t = useT()
  const { anchorRef, panelRef, open, style, toggle } = useFloatingPanel<
    HTMLButtonElement,
    HTMLDivElement
  >({ height: panelHeight(columns.length), width: 240, align: 'end' })
  const visible = columns.filter((c) => !hidden.has(c.id)).length

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="true"
        className={`${toolButton} ${open ? toolButtonOpen : ''}`}
      >
        <Columns3 size={16} />
        {t('tableColumns')}
        <span className="text-gray-400 dark:text-gray-500 font-semibold tabular-nums">
          {visible}/{columns.length}
        </span>
      </button>
      {style &&
        createPortal(
          <div
            ref={panelRef}
            role="group"
            aria-label={t('tableShowColumns')}
            style={style}
            className={floatingPanel}
          >
            <p className={`${eyebrow} px-3 pt-1 pb-2`}>{t('tableShowColumns')}</p>
            {columns.map((c) => {
              const locked = c.hideable === false
              return (
                <button
                  key={c.id}
                  type="button"
                  role="checkbox"
                  aria-checked={!hidden.has(c.id)}
                  disabled={locked}
                  onClick={() => onToggle(c.id)}
                  className={`w-full min-h-9 flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-sm font-bold text-left transition-colors ${
                    locked
                      ? 'text-gray-400 dark:text-gray-500 cursor-default'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <CheckboxMark checked={!hidden.has(c.id)} />
                  <span className="truncate">{c.header}</span>
                  {locked && (
                    <span className="ml-auto text-[10px] font-bold whitespace-nowrap">
                      {t('tableColumnAlways')}
                    </span>
                  )}
                </button>
              )
            })}
            <div className="border-t border-gray-100 dark:border-gray-800 mt-2 pt-2 px-3 pb-1 flex justify-between items-center gap-3">
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                {t('tableColumnsSaved')}
              </span>
              <button
                type="button"
                onClick={onReset}
                className="text-xs font-extrabold text-ink-peach hover:underline"
              >
                {t('tableReset')}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
