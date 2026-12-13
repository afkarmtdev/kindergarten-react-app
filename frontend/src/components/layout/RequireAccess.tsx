import type { ReactNode } from 'react'
import { CuteLoader } from '@/components/ui/Skeletons'
import { NoAccessPage } from '@/pages/NoAccessPage'
import { useAccess } from '@/hooks/useAccess'
import type { PermissionAction, PermissionModule } from '@/types'

interface Props {
  children: ReactNode
  /** The module whose grant opens this route. Leave out for pages every role may open. */
  module?: PermissionModule
  action?: PermissionAction
  /** Superadmin-only routes (Permissions). */
  superadmin?: boolean
}

/**
 * Route guard for admin pages. The API refuses the same requests; this keeps people from
 * landing on a page that would only show errors.
 */
export function RequireAccess({ children, module, action = 'view', superadmin }: Props) {
  const { loading, hasRole, isSuperadmin, can } = useAccess()

  if (loading) return <CuteLoader />
  if (!hasRole) return <NoAccessPage />
  if (superadmin && !isSuperadmin) return <NoAccessPage />
  if (module && !can(module, action)) return <NoAccessPage />
  return <>{children}</>
}
