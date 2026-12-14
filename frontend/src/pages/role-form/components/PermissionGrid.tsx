import { Fragment } from 'react'
import { useT } from '@/hooks/useT'
import { CheckboxMark } from '@/components/ui/data-table/CheckboxMark'
import { TableCheckbox } from '@/components/ui/data-table/TableCheckbox'
import { eyebrow } from '@/components/ui/styles'
import {
  ACTION_LABELS,
  MODULE_GROUPS,
  MODULE_HINTS,
  MODULE_LABELS,
  PERMISSION_ACTIONS,
  columnState,
  hasAction,
  rowState,
  toggleAction,
  toggleColumn,
  toggleRow,
} from '@/lib/permissionModules'
import type { PermissionMap } from '@/types'

interface PermissionGridProps {
  value: PermissionMap
  onChange: (next: PermissionMap) => void
  /** Superadmin: shown fully ticked, nothing clickable */
  readOnly?: boolean
}

const cell = 'w-16 text-center'

/**
 * Module x action grid for a role. Rows follow the sidebar groups; actions a module has no
 * screen for show a dash. On phones each module becomes a card of toggle pills.
 */
export function PermissionGrid({ value, onChange, readOnly = false }: PermissionGridProps) {
  const t = useT()

  // Centred by a flex row: the checkbox button is itself flex, so the cell's text-center misses it
  const box = (checked: boolean, indeterminate: boolean, label: string, onToggle: () => void) => (
    <div className="flex justify-center">
      {readOnly ? (
        <span className="inline-flex opacity-70" aria-label={label}>
          <CheckboxMark checked={checked} indeterminate={indeterminate} />
        </span>
      ) : (
        <TableCheckbox
          checked={checked}
          indeterminate={indeterminate}
          label={label}
          onChange={onToggle}
        />
      )}
    </div>
  )

  return (
    <div className="sm:col-span-2">
      {/* md and up: one table */}
      <div className="hidden md:block rounded-2xl border-2 border-gray-200 dark:border-gray-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-gray-200 dark:border-gray-800">
              <th className={`${eyebrow} text-left px-4 py-3`}>{t('permModule')}</th>
              {PERMISSION_ACTIONS.map((action) => {
                const state = columnState(value, action)
                return (
                  <th key={action} className={`${cell} py-3`}>
                    <div className="flex flex-col items-center gap-1.5">
                      <span className={eyebrow}>{t(ACTION_LABELS[action])}</span>
                      {box(
                        state === 'all',
                        state === 'some',
                        `${t(ACTION_LABELS[action])}: ${t('permRowAll')}`,
                        () => onChange(toggleColumn(value, action))
                      )}
                    </div>
                  </th>
                )
              })}
              <th className={`${cell} py-3 pr-2`}>
                {/* Spacer the size of a checkbox keeps this label on the action labels' line */}
                <div className="flex flex-col items-center gap-1.5">
                  <span className={eyebrow}>{t('permRowAll')}</span>
                  <span className="h-[18px]" aria-hidden />
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {MODULE_GROUPS.map((group, gi) => (
              <Fragment key={gi}>
                {group.label && (
                  <tr className="bg-gray-50 dark:bg-gray-950/60">
                    <td
                      colSpan={PERMISSION_ACTIONS.length + 2}
                      className={`${eyebrow} px-4 py-2 border-t border-gray-200 dark:border-gray-800`}
                    >
                      {t(group.label)}
                    </td>
                  </tr>
                )}
                {group.modules.map((module) => {
                  const row = rowState(value, module)
                  const name = t(MODULE_LABELS[module])
                  return (
                    <tr
                      key={module}
                      className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50/60 dark:hover:bg-gray-800/30"
                    >
                      <td className="px-4 py-3">
                        <p className="font-extrabold text-gray-900 dark:text-gray-100">{name}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {t(MODULE_HINTS[module])}
                        </p>
                      </td>
                      {PERMISSION_ACTIONS.map((action) => (
                        <td key={action} className={`${cell} py-3`}>
                          {hasAction(module, action) ? (
                            box(
                              value[module][action],
                              false,
                              `${name}: ${t(ACTION_LABELS[action])}`,
                              () => onChange(toggleAction(value, module, action))
                            )
                          ) : (
                            <span className="text-gray-300 dark:text-gray-700" aria-hidden>
                              -
                            </span>
                          )}
                        </td>
                      ))}
                      <td className={`${cell} py-3 pr-2`}>
                        {box(row === 'all', row === 'some', `${name}: ${t('permRowAll')}`, () =>
                          onChange(toggleRow(value, module))
                        )}
                      </td>
                    </tr>
                  )
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones: a card per module with pill toggles */}
      <div className="md:hidden space-y-4">
        {MODULE_GROUPS.map((group, gi) => (
          <div key={gi} className="space-y-2">
            {group.label && <p className={`${eyebrow} px-1`}>{t(group.label)}</p>}
            {group.modules.map((module) => (
              <div
                key={module}
                className="rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-3.5"
              >
                <p className="font-extrabold text-sm text-gray-900 dark:text-gray-100">
                  {t(MODULE_LABELS[module])}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2.5">
                  {t(MODULE_HINTS[module])}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PERMISSION_ACTIONS.filter((a) => hasAction(module, a)).map((action) => {
                    const on = value[module][action]
                    return (
                      <button
                        key={action}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        disabled={readOnly}
                        onClick={() => onChange(toggleAction(value, module, action))}
                        className={`h-8 px-3 rounded-full text-xs font-extrabold border-2 transition-colors disabled:opacity-70 ${
                          on
                            ? 'bg-wash-peach text-ink-peach border-transparent'
                            : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        {t(ACTION_LABELS[action])}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
