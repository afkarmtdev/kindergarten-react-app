import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AdminBearIcon } from '@/components/admin/AdminBearIcon'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAccess } from '@/hooks/useAccess'
import { useT } from '@/hooks/useT'
import { firstAllowedPath } from '@/lib/adminModules'
import { secondaryButton } from '@/components/ui/styles'

/** Shown inside the admin layout when the role cannot open a page, or the login has no role. */
export function NoAccessPage() {
  const t = useT()
  const { hasRole, can } = useAccess()
  usePageTitle(hasRole ? t('noAccessTitle') : t('noRoleTitle'))
  const home = firstAllowedPath(hasRole, (m) => can(m, 'view'))

  return (
    <div className="p-4 md:p-8 flex items-center justify-center min-h-[60vh]">
      <div className="max-w-md w-full text-center bg-white dark:bg-gray-900 rounded-3xl p-8 border-2 border-gray-200 dark:border-gray-800">
        <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-kinder-orange flex items-center justify-center">
          <AdminBearIcon size={60} eyeState="half" />
        </div>
        <h1 className="font-fun font-bold text-2xl md:text-3xl text-gray-900 dark:text-white mb-2">
          {hasRole ? t('noAccessTitle') : t('noRoleTitle')}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          {hasRole ? t('noAccessBody') : t('noRoleBody')}
        </p>
        {home && (
          <Link to={home} className={`${secondaryButton} w-full sm:w-auto`}>
            <ArrowLeft size={16} />
            {t('noAccessBack')}
          </Link>
        )}
      </div>
    </div>
  )
}
