import type { TranslationKey } from '@/lib/translations'
import type { SystemRoleKey } from '@/types'

const SYSTEM_NAMES: Record<SystemRoleKey, TranslationKey> = {
  superadmin: 'roleSuperadmin',
  teacher: 'roleTeacher',
  staff: 'roleStaff',
}

const SYSTEM_DESCRIPTIONS: Record<SystemRoleKey, TranslationKey> = {
  superadmin: 'roleSuperadminDesc',
  teacher: 'roleTeacherDesc',
  staff: 'roleStaffDesc',
}

type T = (key: TranslationKey, vars?: Record<string, string | number>) => string

/** Built-in roles are shown in the current language; custom roles by the name they were given. */
export function roleName(t: T, role: { key: SystemRoleKey | null; name: string } | null) {
  if (!role) return t('permStatusNoAccess')
  return role.key ? t(SYSTEM_NAMES[role.key]) : role.name
}

export function roleDescription(
  t: T,
  role: { key: SystemRoleKey | null; description: string | null }
) {
  return role.key ? t(SYSTEM_DESCRIPTIONS[role.key]) : (role.description ?? '')
}
