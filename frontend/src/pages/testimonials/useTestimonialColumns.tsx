import { useMemo } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { VisibilityToggle } from '@/components/ui/data-table/VisibilityToggle'
import type { Column } from '@/components/ui/data-table/types'
import type { Testimonial } from '@/types'

interface Options {
  canEdit: boolean
  /** Omitted when the role may not edit: the state shows as a plain marker */
  onToggleVisible?: (testimonial: Testimonial) => void
}

/** Column definitions for the Testimonials table. Sort keys match the backend whitelist. */
export function useTestimonialColumns({
  canEdit,
  onToggleVisible,
}: Options): Column<Testimonial>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<Testimonial>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums whitespace-nowrap'
    const dash = <span className="text-gray-400 dark:text-gray-500">-</span>
    return [
      {
        id: 'parent',
        header: t('testimonialName'),
        sortKey: 'parent_name',
        hideable: false,
        csv: (r) => r.parent_name,
        cell: (r, { compact }) => (
          <AvatarCell
            name={r.parent_name}
            photoUrl={r.avatar_url}
            subtitle={r.parent_role || undefined}
            to={canEdit ? `/admin/testimonials/${r.id}/edit` : undefined}
            compact={compact}
          />
        ),
      },
      {
        id: 'quote',
        header: t('testimonialQuote'),
        wrap: true,
        width: 'max-w-md',
        csv: (r) => r.quote,
        cell: (r) => (
          <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={r.quote}>
            {r.quote}
          </span>
        ),
      },
      {
        id: 'role',
        header: t('testimonialRole'),
        sortKey: 'parent_role',
        defaultHidden: true,
        csv: (r) => r.parent_role ?? '',
        cell: (r) =>
          r.parent_role ? (
            <span className="text-gray-700 dark:text-gray-300">{r.parent_role}</span>
          ) : (
            dash
          ),
      },
      {
        id: 'order',
        header: t('testimonialOrder'),
        headerCell: t('testimonialOrderShort'),
        sortKey: 'display_order',
        align: 'center',
        csv: (r) => String(r.display_order),
        cell: (r) => <span className={muted}>{r.display_order}</span>,
      },
      {
        id: 'shown',
        header: t('testimonialVisible'),
        headerCell: t('visibilityShown'),
        sortKey: 'is_visible',
        align: 'center',
        csv: (r) => (r.is_visible ? 'yes' : 'no'),
        cell: (r) => (
          <VisibilityToggle
            visible={r.is_visible}
            name={r.parent_name}
            onToggle={onToggleVisible ? () => onToggleVisible(r) : undefined}
          />
        ),
      },
      {
        id: 'added',
        header: t('testimonialAdded'),
        sortKey: 'created_at',
        csv: (r) => r.created_at,
        cell: (r) => <span className={muted}>{formatShortDate(r.created_at, lang)}</span>,
      },
      {
        id: 'photo',
        header: t('testimonialAvatar'),
        defaultHidden: true,
        csv: (r) => r.avatar_url ?? '',
        cell: (r) =>
          r.avatar_url ? (
            <a
              href={r.avatar_url}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-extrabold text-ink-sky hover:underline"
            >
              {t('tableView')}
            </a>
          ) : (
            dash
          ),
      },
    ]
  }, [t, lang, canEdit, onToggleVisible])
}
