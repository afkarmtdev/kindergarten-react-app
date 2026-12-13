import { Navigate } from 'react-router-dom'
import { CuteLoader } from '@/components/ui/Skeletons'
import { NoAccessPage } from '@/pages/NoAccessPage'
import { useAccess } from '@/hooks/useAccess'
import { firstAllowedPath } from '@/lib/adminModules'

/** /admin: send each login to the first page its role can open. */
export function AdminHome() {
  const { loading, hasRole, can } = useAccess()
  if (loading) return <CuteLoader />
  const path = firstAllowedPath(hasRole, (m) => can(m, 'view'))
  return path ? <Navigate to={path} replace /> : <NoAccessPage />
}
