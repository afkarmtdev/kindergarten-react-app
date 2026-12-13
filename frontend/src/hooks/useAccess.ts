import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { accessApi } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import type { ModuleGrant, PermissionAction, PermissionModule } from '@/types'

const NONE: ModuleGrant = { view: false, create: false, edit: false, delete: false }

/**
 * The signed-in admin's role and grants (GET /api/access/me). The API enforces the same
 * grants; this only decides what the screens offer. Refetched when the tab regains focus,
 * so a role change by a superadmin reaches open sessions without a reload.
 */
export function useAccess() {
  const { user } = useAuth()
  const { data, isLoading, isError } = useQuery({
    queryKey: ['access', 'me', user?.id],
    queryFn: accessApi.me,
    enabled: !!user,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  })

  const can = useCallback(
    (module: PermissionModule, action: PermissionAction = 'view') =>
      data?.permissions[module]?.[action] === true,
    [data]
  )

  return {
    access: data ?? null,
    loading: !!user && isLoading,
    error: isError,
    hasRole: !!data?.role,
    isSuperadmin: data?.is_superadmin === true,
    can,
  }
}

/** One module's grant: `const can = useCan('fees')`, then `can.create && <AddButton />`. */
export function useCan(module: PermissionModule): ModuleGrant {
  const { access } = useAccess()
  return access?.permissions[module] ?? NONE
}
