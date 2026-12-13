import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { Parent } from '@/types'

/** Children shown by name in a cell before the rest collapse into "+n" */
const NAMES_SHOWN = 2

/** Column definitions for the Parents table. Sort keys match the backend whitelist. */
export function useParentColumns(canEdit: boolean): Column<Parent>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<Parent>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    const dash = <span className="text-gray-400 dark:text-gray-500">-</span>
    return [
      {
        id: 'name',
        header: t('parent'),
        sortKey: 'full_name',
        hideable: false,
        csv: (p) => p.full_name,
        cell: (p, { compact }) => (
          <AvatarCell
            name={p.full_name}
            to={canEdit ? `/admin/parents/${p.id}/edit` : undefined}
            compact={compact}
            subtitle={p.email ?? undefined}
          />
        ),
      },
      {
        id: 'phone',
        header: t('phoneNumber'),
        sortKey: 'phone',
        csv: (p) => p.phone,
        cell: (p) => <span className={muted}>{p.phone}</span>,
      },
      {
        id: 'email',
        header: t('emailAddress'),
        sortKey: 'email',
        defaultHidden: true,
        csv: (p) => p.email ?? '',
        cell: (p) => (p.email ? <span className={muted}>{p.email}</span> : dash),
      },
      {
        id: 'children',
        header: t('colChildren'),
        csv: (p) => (p.children_names ?? []).join('; '),
        cell: (p) => {
          const names = p.children_names ?? []
          if (names.length === 0) return dash
          const extra = names.length - NAMES_SHOWN
          return (
            <span className="font-bold text-gray-800 dark:text-gray-100" title={names.join(', ')}>
              {names.slice(0, NAMES_SHOWN).join(', ')}
              {extra > 0 && (
                <span className="ml-1.5 inline-flex h-5 items-center px-1.5 rounded-md bg-wash-sky text-ink-sky text-[11px] font-extrabold tabular-nums">
                  +{extra}
                </span>
              )}
            </span>
          )
        },
      },
      {
        id: 'portal',
        header: t('colPortal'),
        csv: (p) => (p.access_code ? 'yes' : 'no'),
        cell: (p) => (
          <StatusChip tone={p.access_code ? 'mint' : 'gray'}>
            {t(p.access_code ? 'portalIssued' : 'portalNone')}
          </StatusChip>
        ),
      },
      {
        id: 'created',
        header: t('entryCreated'),
        sortKey: 'created_at',
        align: 'right',
        csv: (p) => p.created_at?.slice(0, 10),
        cell: (p) => <span className={muted}>{formatShortDate(p.created_at, lang)}</span>,
      },
    ]
  }, [t, lang, canEdit])
}
