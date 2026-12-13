import { Link } from 'react-router-dom'
import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Testimonial } from '@/types'

interface TestimonialMobileRowProps {
  testimonial: Testimonial
  canEdit: boolean
}

/**
 * Stacked Testimonials row for phones: photo, name and class, then the quote, then the order
 * and a Hidden chip. A link to the entry page; show/hide and delete are in the row menu.
 */
export function TestimonialMobileRow({ testimonial: r, canEdit }: TestimonialMobileRowProps) {
  const t = useT()
  const body = (
    <div className="space-y-1.5 py-0.5">
      <AvatarCell
        name={r.parent_name}
        photoUrl={r.avatar_url}
        subtitle={r.parent_role || undefined}
        size="list"
      />
      <div className="pl-[52px] space-y-1.5">
        <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3">{r.quote}</p>
        <div className="flex flex-wrap items-center gap-2">
          {!r.is_visible && <StatusChip tone="gray">{t('visibilityHidden')}</StatusChip>}
          <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
            {t('testimonialOrderShort')} {r.display_order}
          </span>
        </div>
      </div>
    </div>
  )

  return canEdit ? (
    <Link to={`/admin/testimonials/${r.id}/edit`} className="block">
      {body}
    </Link>
  ) : (
    body
  )
}
