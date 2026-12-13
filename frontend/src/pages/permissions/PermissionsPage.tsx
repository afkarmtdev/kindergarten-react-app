import { Link, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton } from '@/components/ui/styles'
import { StatusTabs } from '@/components/ui/data-table/StatusTabs'
import { StaffTable } from './components/StaffTable'
import { RolesTable } from './components/RolesTable'

/** /admin/permissions: staff logins and the roles they hold. Superadmin only. */
export function PermissionsPage() {
  usePageTitle('Permissions')
  const t = useT()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'roles' ? 'roles' : 'staff'

  const tabs = (
    <StatusTabs
      tabs={[
        { value: 'staff', label: t('permStaffTab') },
        { value: 'roles', label: t('permRolesTab') },
      ]}
      value={tab}
      onChange={(v) => setParams(v === 'roles' ? { tab: 'roles' } : {}, { replace: true })}
    />
  )

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('permissions')}
        subtitle={t('permissionsSubtitle')}
        actions={
          tab === 'roles' ? (
            <Link
              to="/admin/permissions/roles/new"
              className={`${primaryButton} flex-1 md:flex-none`}
            >
              <Plus size={16} />
              {t('permNewRole')}
            </Link>
          ) : (
            <Link
              to="/admin/permissions/staff/new"
              className={`${primaryButton} flex-1 md:flex-none`}
            >
              <Plus size={16} />
              {t('permInviteStaff')}
            </Link>
          )
        }
      />
      {tab === 'roles' ? <RolesTable tabs={tabs} /> : <StaffTable tabs={tabs} />}
    </div>
  )
}
