import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton } from '@/components/ui/styles'
import type { StaffAccount } from '@/types'

export function StaffRowActions({ account }: { account: StaffAccount }) {
  const t = useT()
  return (
    <Link
      to={`/admin/permissions/staff/${account.id}/edit`}
      title={t('tableEdit')}
      aria-label={t('tableEdit')}
      className={rowActionButton}
    >
      <Pencil size={16} />
    </Link>
  )
}
