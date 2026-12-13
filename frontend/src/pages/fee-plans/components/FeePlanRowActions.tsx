import { Link } from 'react-router-dom'
import { Pencil, Trash2, Zap } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import { RowMenu, type RowMenuItem } from '@/components/ui/data-table/RowMenu'
import type { FeePlan } from '@/types'

interface FeePlanRowActionsProps {
  plan: FeePlan
  canEdit: boolean
  /** Generate fees from this plan. Omitted when the role may not create fees */
  onUse?: (plan: FeePlan) => void
  /** Omitted when the role may not delete fees */
  onDelete?: (plan: FeePlan) => void
  /** table: icon buttons. menu: one "more" menu, for phones */
  variant: 'table' | 'menu'
}

export function FeePlanRowActions({
  plan,
  canEdit,
  onUse,
  onDelete,
  variant,
}: FeePlanRowActionsProps) {
  const t = useT()
  const editTo = `/admin/fee-plans/${plan.id}/edit`

  if (variant === 'menu') {
    const items: RowMenuItem[] = []
    if (onUse) items.push({ icon: Zap, label: t('usePlan'), onClick: () => onUse(plan) })
    if (canEdit) items.push({ icon: Pencil, label: t('tableEdit'), to: editTo })
    if (onDelete) {
      items.push({
        icon: Trash2,
        label: t('tableDelete'),
        onClick: () => onDelete(plan),
        danger: true,
      })
    }
    return <RowMenu items={items} />
  }

  return (
    <>
      {onUse && (
        <button
          type="button"
          onClick={() => onUse(plan)}
          title={t('usePlan')}
          aria-label={t('usePlan')}
          className={rowActionButton}
        >
          <Zap size={16} />
        </button>
      )}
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
          onClick={() => onDelete(plan)}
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
