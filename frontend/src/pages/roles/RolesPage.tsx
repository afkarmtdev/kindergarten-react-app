import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { PageHeader } from '@/components/ui/PageHeader'
import { primaryButton } from '@/components/ui/styles'
import { RolesTable } from './components/RolesTable'

/** /admin/roles: the roles and what each can see and change. Superadmin only. */
export function RolesPage() {
  usePageTitle('Roles')
  const t = useT()

  return (
    <div className="p-4 md:p-8 space-y-5">
      <PageHeader
        title={t('rolesPage')}
        subtitle={t('rolesSubtitle')}
        actions={
          <Link to="/admin/roles/new" className={`${primaryButton} flex-1 md:flex-none`}>
            <Plus size={16} />
            {t('permNewRole')}
          </Link>
        }
      />
      <RolesTable />
    </div>
  )
}
