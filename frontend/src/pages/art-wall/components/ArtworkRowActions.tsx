import { Link } from 'react-router-dom'
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { ArtWallItem } from '@/types'

interface ArtworkRowActionsProps {
  item: ArtWallItem
  canEdit: boolean
  /** Omitted when the role may not edit. In the table show/hide is its own column */
  onToggleVisible?: (item: ArtWallItem) => void
  /** Omitted when the role may not delete artwork */
  onDelete?: (item: ArtWallItem) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function ArtworkRowActions({
  item,
  canEdit,
  onToggleVisible,
  onDelete,
  variant,
}: ArtworkRowActionsProps) {
  const t = useT()
  const editTo = `/admin/art-wall/${item.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onToggleVisible) {
      items.push(
        item.is_visible
          ? { icon: EyeOff, label: t('visibilityHide'), onClick: () => onToggleVisible(item) }
          : { icon: Eye, label: t('visibilityShow'), onClick: () => onToggleVisible(item) }
      )
    }
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(item),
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
          onClick={() => onDelete(item)}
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
