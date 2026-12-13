import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useAuth } from '@/hooks/useAuth'
import { useSettingsStore } from '@/store/settingsStore'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Column } from '@/components/ui/data-table/types'
import type { StaffAccount } from '@/types'
import { STAFF_STATUS } from './staffStatus'

export function formatSignIn(iso: string | null, lang: 'en' | 'ms', never: string) {
  if (!iso) return never
  return new Date(iso).toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function useStaffColumns(): Column<StaffAccount>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const { user } = useAuth()

  return useMemo(
    () => [
      {
        id: 'name',
        header: t('permColName'),
        hideable: false,
        cell: (a, { compact }) => (
          <AvatarCell
            name={a.full_name || a.email}
            compact={compact}
            to={`/admin/permissions/staff/${a.id}/edit`}
            subtitle={
              <>
                {a.email}
                {a.id === user?.id && (
                  <span className="ml-1.5 font-extrabold text-ink-peach">{t('permYou')}</span>
                )}
              </>
            }
          />
        ),
        csv: (a) => a.full_name ?? '',
      },
      {
        id: 'email',
        header: t('permColEmail'),
        defaultHidden: true,
        cell: (a) => <span className="text-gray-600 dark:text-gray-300">{a.email}</span>,
        csv: (a) => a.email,
      },
      {
        id: 'role',
        header: t('permColRole'),
        cell: (a) => (
          <span className="font-bold text-gray-700 dark:text-gray-200">
            {a.role_name ?? <span className="text-gray-400 dark:text-gray-500">-</span>}
          </span>
        ),
        csv: (a) => a.role_name ?? '',
      },
      {
        id: 'status',
        header: t('permColStatus'),
        cell: (a) => (
          <StatusChip tone={STAFF_STATUS[a.status].tone}>
            {t(STAFF_STATUS[a.status].label)}
          </StatusChip>
        ),
        csv: (a) => t(STAFF_STATUS[a.status].label),
      },
      {
        id: 'last_sign_in',
        header: t('permColLastSignIn'),
        cell: (a) => (
          <span className="tabular-nums text-gray-600 dark:text-gray-300">
            {formatSignIn(a.last_sign_in_at, lang, t('permNever'))}
          </span>
        ),
        csv: (a) => a.last_sign_in_at ?? '',
      },
    ],
    [t, lang, user?.id]
  )
}
