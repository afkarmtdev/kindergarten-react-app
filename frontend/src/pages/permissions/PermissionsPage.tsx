import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton } from '@/components/ui/styles'
import { ROLES_PATH } from '@/lib/adminModules'
import { StaffTable } from './components/StaffTable'

/** /admin/permissions: staff logins and the role each holds. Superadmin only. */
export function PermissionsPage() {
  usePageTitle('Permissions')
  const t = useT()
  const [params] = useSearchParams()

  // Roles was a tab here before it got its own page
  if (params.get('tab') === 'roles') return <Navigate to={ROLES_PATH} replace />

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('permissions')}
        subtitle={t('permissionsSubtitle')}
        actions={
          <Link
            to="/admin/permissions/staff/new"
            className={`${primaryButton} flex-1 md:flex-none`}
          >
            <Plus size={16} />
            {t('permInviteStaff')}
          </Link>
        }
      />
      <StaffTable />
    </div>
  )
}
