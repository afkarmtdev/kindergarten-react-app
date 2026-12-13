import { Hono } from 'hono'

const access = new Hono()

// GET /api/access/me — the signed-in admin's role and grants (set by permissionMiddleware).
// Open to every login, including ones with no role, so the app can show "no access".
access.get('/me', (c) => c.json(c.get('staffAccess')))

export default access
