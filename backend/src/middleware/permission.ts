import type { Context, Next } from 'hono'
import { isAllowed, resolveRequirement } from '../lib/accessRules'
import { loadStaffAccess } from '../lib/staffAccess'

/**
 * Runs after authMiddleware on every admin /api route: loads the login's role and grants,
 * puts them on the context as `staffAccess`, and answers 403 when the request needs a grant
 * the role does not have (see lib/accessRules.ts).
 */
export async function permissionMiddleware(c: Context, next: Next) {
  const user = c.get('user')
  if (!user?.id) return c.json({ error: 'Unauthorized' }, 401)

  let access
  try {
    access = await loadStaffAccess(user.id)
  } catch {
    return c.json({ error: 'Failed to check permissions' }, 500)
  }

  const apiPath = c.req.path.replace(/^\/api/, '')
  if (!isAllowed(resolveRequirement(c.req.method, apiPath), access)) {
    return c.json({ error: 'You do not have permission to do this' }, 403)
  }

  c.set('staffAccess', access)
  await next()
}
