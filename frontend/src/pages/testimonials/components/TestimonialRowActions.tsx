import { Link } from 'react-router-dom'
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { Testimonial } from '@/types'

interface TestimonialRowActionsProps {
  testimonial: Testimonial
  canEdit: boolean
  /** Omitted when the role may not edit. In the table show/hide is its own column */
  onToggleVisible?: (testimonial: Testimonial) => void
  /** Omitted when the role may not delete testimonials */
  onDelete?: (testimonial: Testimonial) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function TestimonialRowActions({
  testimonial,
  canEdit,
  onToggleVisible,
  onDelete,
  variant,
}: TestimonialRowActionsProps) {
  const t = useT()
  const editTo = `/admin/testimonials/${testimonial.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onToggleVisible) {
      items.push(
        testimonial.is_visible
          ? {
              icon: EyeOff,
              label: t('visibilityHide'),
              onClick: () => onToggleVisible(testimonial),
            }
          : { icon: Eye, label: t('visibilityShow'), onClick: () => onToggleVisible(testimonial) }
      )
    }
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(testimonial),
        danger: true,
      })
    }
    return <RowMenu items={items} />
  }

  return (
    <>
      {canEdit && (
        <Link
          to={editTo}
          title={t('tableEdit')}
          aria-label={t('tableEdit')}
          className={rowActionButton}
        >
          <Pencil size={16} />
        </Link>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(testimonial)}
          title={t('tableDelete')}
          aria-label={t('tableDelete')}
          className={rowDeleteButton}
        >
          <Trash2 size={16} />
        </button>
      )}
    </>
  )
}
