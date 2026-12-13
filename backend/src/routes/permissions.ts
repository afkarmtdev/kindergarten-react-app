import { Hono, type Context } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { Role, SystemRoleKey } from '@kindergarten/types'
import { supabase } from '../db/supabase'
import { sanitiseStrings } from '../lib/sanitise'
import { auditCreate, auditDelete, auditUpdate, getActor } from '../lib/audit'
import { logger } from '../lib/logger'
import { isValidUUID } from '../lib/validation'
import {
  fullPermissionMap,
  normalisePermissionMap,
  permissionMapToRows,
  rowsToPermissionMap,
  type PermissionRow,
} from '../lib/permissions'
import { clearStaffAccessCache } from '../lib/staffAccess'
import {
  mergeStaffAccounts,
  pageStaffAccounts,
  type AuthUserLike,
  type StaffRowLike,
} from '../lib/staffAccounts'

// Superadmin only: permissionMiddleware refuses /api/permissions/* for every other role.
const permissions = new Hono()

const ROLE_COLUMNS =
  'id, key, name, description, is_system, created_at, created_by, modified_at, modified_by, role_permissions(module, can_view, can_create, can_edit, can_delete)'

interface RoleRow {
  id: string
  key: SystemRoleKey | null
  name: string
  description: string | null
  is_system: boolean
  created_at: string
  created_by: string | null
  modified_at: string | null
  modified_by: string | null
  role_permissions: PermissionRow[] | null
}

function toRole(row: RoleRow, staffCount: number): Role {
  const { role_permissions, ...rest } = row
  return {
    ...rest,
    permissions:
      row.key === 'superadmin' ? fullPermissionMap() : rowsToPermissionMap(role_permissions),
    staff_count: staffCount,
  }
}

async function staffCountsByRole(): Promise<Record<string, number>> {
  const { data, error } = await supabase.from('staff_accounts').select('role_id')
  if (error) throw new Error(error.message)
  const counts: Record<string, number> = {}
  for (const r of (data ?? []) as { role_id: string | null }[]) {
    if (r.role_id) counts[r.role_id] = (counts[r.role_id] ?? 0) + 1
  }
  return counts
}

async function findLiveRole(id: string) {
  return supabase
    .from('roles')
    .select('id, key, is_system')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
}

async function savePermissions(c: Context, roleId: string, input: unknown) {
  const rows = permissionMapToRows(roleId, normalisePermissionMap(input)).map((r) => ({
    ...r,
    modified_at: new Date().toISOString(),
    modified_by: getActor(c),
  }))
  return supabase.from('role_permissions').upsert(rows, { onConflict: 'role_id,module' })
}

const grantSchema = z.object({
  view: z.boolean().optional(),
  create: z.boolean().optional(),
  edit: z.boolean().optional(),
  delete: z.boolean().optional(),
})

const roleSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300).nullable().optional(),
  permissions: z.record(z.string(), grantSchema).optional(),
})

const isUniqueViolation = (error: { code?: string } | null) => error?.code === '23505'

// ── Roles ─────────────────────────────────────────────────────────────────────

// GET /roles — every live role, built-in first, with its grants and staff count
permissions.get('/roles', async (c) => {
  const { data, error } = await supabase
    .from('roles')
    .select(ROLE_COLUMNS)
    .is('deleted_at', null)
    .order('is_system', { ascending: false })
    .order('name')

  let counts: Record<string, number>
  try {
    counts = await staffCountsByRole()
  } catch (err) {
    logger.error({ error: (err as Error).message }, 'Failed to count staff per role')
    return c.json({ error: 'Failed to fetch roles' }, 500)
  }
  if (error) {
    logger.error({ error: error.message }, 'Failed to fetch roles')
    return c.json({ error: 'Failed to fetch roles' }, 500)
  }

  const roles = ((data ?? []) as RoleRow[]).map((r) => toRole(r, counts[r.id] ?? 0))
  return c.json({
    data: roles,
    meta: { total: roles.length, page: 1, limit: roles.length, totalPages: 1 },
  })
})

// GET /roles/:id
permissions.get('/roles/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  const { data, error } = await supabase
    .from('roles')
    .select(ROLE_COLUMNS)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (error || !data) return c.json({ error: 'Role not found' }, 404)

  let counts: Record<string, number>
  try {
    counts = await staffCountsByRole()
  } catch (err) {
    logger.error({ error: (err as Error).message }, 'Failed to count staff per role')
    return c.json({ error: 'Failed to fetch role' }, 500)
  }
  return c.json(toRole(data as RoleRow, counts[id] ?? 0))
})

// POST /roles — a custom role
permissions.post('/roles', zValidator('json', roleSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))

  const { data, error } = await supabase
    .from('roles')
    .insert({
      name: body.name,
      description: body.description || null,
      is_system: false,
      ...auditCreate(c),
    })
    .select('id')
    .single()

  if (isUniqueViolation(error))
    return c.json({ error: 'A role with this name already exists' }, 409)
  if (error || !data) {
    logger.error({ error: error?.message }, 'Failed to create role')
    return c.json({ error: 'Failed to create role' }, 500)
  }

  const { error: permError } = await savePermissions(c, data.id, body.permissions)
  if (permError) {
    logger.error({ error: permError.message }, 'Failed to save role permissions')
    // Do not leave a half-made role holding the name
    await supabase.from('roles').update(auditDelete(c)).eq('id', data.id)
    return c.json({ error: 'Failed to create role' }, 500)
  }

  return c.json({ id: data.id }, 201)
})

// PUT /roles/:id — built-in roles keep their name; Superadmin cannot be changed
permissions.put('/roles/:id', zValidator('json', roleSchema.partial()), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  const { data: role, error: findError } = await findLiveRole(id)
  if (findError || !role) return c.json({ error: 'Role not found' }, 404)
  if (role.key === 'superadmin') {
    return c.json({ error: 'Superadmin always has full access' }, 400)
  }

  const changes: Record<string, unknown> = {}
  if (body.name !== undefined && !role.is_system) changes.name = body.name
  if (body.description !== undefined) changes.description = body.description || null

  const { error } = await supabase
    .from('roles')
    .update({ ...changes, ...auditUpdate(c) })
    .eq('id', id)
  if (isUniqueViolation(error))
    return c.json({ error: 'A role with this name already exists' }, 409)
  if (error) {
    logger.error({ error: error.message }, 'Failed to update role')
    return c.json({ error: 'Failed to update role' }, 500)
  }

  if (body.permissions !== undefined) {
    const { error: permError } = await savePermissions(c, id, body.permissions)
    if (permError) {
      logger.error({ error: permError.message }, 'Failed to save role permissions')
      return c.json({ error: 'Failed to update role' }, 500)
    }
  }

  clearStaffAccessCache()
  return c.json({ id })
})

// DELETE /roles/:id — custom roles with nobody on them
permissions.delete('/roles/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  const { data: role, error: findError } = await findLiveRole(id)
  if (findError || !role) return c.json({ error: 'Role not found' }, 404)
  if (role.is_system) return c.json({ error: 'Built-in roles cannot be deleted' }, 400)

  const { count, error: countError } = await supabase
    .from('staff_accounts')
    .select('user_id', { count: 'exact', head: true })
    .eq('role_id', id)
  if (countError) {
    logger.error({ error: countError.message }, 'Failed to count staff on role')
    return c.json({ error: 'Failed to delete role' }, 500)
  }
  if ((count ?? 0) > 0) {
    return c.json({ error: 'Move the staff on this role to another role first' }, 409)
  }

  const { error } = await supabase
    .from('roles')
    .update(auditDelete(c))
    .eq('id', id)
    .is('deleted_at', null)
  if (error) {
    logger.error({ error: error.message }, 'Failed to delete role')
    return c.json({ error: 'Failed to delete role' }, 500)
  }

  clearStaffAccessCache()
  return c.json({ message: 'Role deleted' })
})

// ── Staff logins ──────────────────────────────────────────────────────────────

const PER_PAGE = 200
const MAX_PAGES = 20

async function listAllAuthUsers(): Promise<AuthUserLike[]> {
  const users: AuthUserLike[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: PER_PAGE })
    if (error) throw new Error(error.message)
    users.push(...data.users)
    if (data.users.length < PER_PAGE) break
  }
  return users
}

async function staffRows(userId?: string): Promise<StaffRowLike[]> {
  let query = supabase
    .from('staff_accounts')
    .select('user_id, full_name, role_id, roles(name, deleted_at)')
  if (userId) query = query.eq('user_id', userId)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data ?? []
}

const setPasswordUrl = () =>
  `${process.env.FRONTEND_URL ?? 'http://localhost:5173'}/admin/set-password`

const staffListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  role_id: z.string().uuid().optional().or(z.literal('')),
  status: z.enum(['active', 'invited', 'no_access']).optional().or(z.literal('')),
})

// GET /staff — every Supabase Auth login with its role
permissions.get('/staff', zValidator('query', staffListSchema), async (c) => {
  const { page, limit, search, role_id, status } = c.req.valid('query')
  try {
    const [users, rows] = await Promise.all([listAllAuthUsers(), staffRows()])
    return c.json(
      pageStaffAccounts(mergeStaffAccounts(users, rows), {
        page,
        limit,
        search,
        role_id: role_id || undefined,
        status: status || undefined,
      })
    )
  } catch (err) {
    logger.error({ error: (err as Error).message }, 'Failed to fetch staff')
    return c.json({ error: 'Failed to fetch staff' }, 500)
  }
})

async function staffAccount(userId: string) {
  const { data, error } = await supabase.auth.admin.getUserById(userId)
  if (error || !data.user) return null
  const [account] = mergeStaffAccounts([data.user as AuthUserLike], await staffRows(userId))
  return account
}

// GET /staff/:id
permissions.get('/staff/:id', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  try {
    const account = await staffAccount(id)
    if (!account) return c.json({ error: 'Staff login not found' }, 404)
    return c.json(account)
  } catch (err) {
    logger.error({ error: (err as Error).message }, 'Failed to fetch staff login')
    return c.json({ error: 'Failed to fetch staff login' }, 500)
  }
})

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  full_name: z.string().trim().min(1).max(100),
  role_id: z.string().uuid(),
})

// POST /staff/invite — make the login and hand back a one-time link to set a password.
// The link is returned rather than emailed: Supabase's built-in mailer on the free tier
// only delivers to the project's team members.
permissions.post('/staff/invite', zValidator('json', inviteSchema), async (c) => {
  const body = sanitiseStrings(c.req.valid('json'))

  const { data: role, error: roleError } = await findLiveRole(body.role_id)
  if (roleError || !role) return c.json({ error: 'Role not found' }, 400)

  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'invite',
    email: body.email,
    options: { data: { full_name: body.full_name }, redirectTo: setPasswordUrl() },
  })
  if (error?.code === 'email_exists' || error?.status === 422) {
    return c.json({ error: 'A login with this email already exists' }, 409)
  }
  if (error || !data.user) {
    logger.error({ error: error?.message }, 'Failed to invite staff')
    return c.json({ error: 'Failed to invite staff' }, 500)
  }

  const { error: rowError } = await supabase.from('staff_accounts').upsert(
    {
      user_id: data.user.id,
      full_name: body.full_name,
      role_id: body.role_id,
      ...auditCreate(c),
    },
    { onConflict: 'user_id' }
  )
  if (rowError) {
    logger.error({ error: rowError.message }, 'Failed to save invited staff role')
    return c.json({ error: 'Failed to invite staff' }, 500)
  }

  clearStaffAccessCache()
  return c.json({ id: data.user.id, link: data.properties.action_link }, 201)
})

const staffUpdateSchema = z.object({
  full_name: z.string().trim().min(1).max(100).optional(),
  role_id: z.string().uuid().nullable().optional(),
})

// PUT /staff/:id — name and role (null role = no access). Nobody changes their own role,
// so there is always at least one superadmin left.
permissions.put('/staff/:id', zValidator('json', staffUpdateSchema), async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)
  const body = sanitiseStrings(c.req.valid('json'))

  if (body.role_id !== undefined && id === getActor(c)) {
    return c.json({ error: 'You cannot change your own role' }, 400)
  }
  if (body.role_id) {
    const { data: role, error: roleError } = await findLiveRole(body.role_id)
    if (roleError || !role) return c.json({ error: 'Role not found' }, 400)
  }

  const { data: userData, error: userError } = await supabase.auth.admin.getUserById(id)
  if (userError || !userData.user) return c.json({ error: 'Staff login not found' }, 404)

  const { data: existing, error: findError } = await supabase
    .from('staff_accounts')
    .select('user_id')
    .eq('user_id', id)
    .maybeSingle()
  if (findError) {
    logger.error({ error: findError.message }, 'Failed to find staff login')
    return c.json({ error: 'Failed to update staff login' }, 500)
  }

  const changes: Record<string, unknown> = {}
  if (body.full_name !== undefined) changes.full_name = body.full_name
  if (body.role_id !== undefined) changes.role_id = body.role_id

  const { error } = existing
    ? await supabase
        .from('staff_accounts')
        .update({ ...changes, ...auditUpdate(c) })
        .eq('user_id', id)
    : await supabase.from('staff_accounts').insert({ user_id: id, ...changes, ...auditCreate(c) })
  if (error) {
    logger.error({ error: error.message }, 'Failed to update staff login')
    return c.json({ error: 'Failed to update staff login' }, 500)
  }

  clearStaffAccessCache()
  return c.json({ id })
})

// POST /staff/:id/link — a fresh one-time link to set a password (expired invite, forgotten password)
permissions.post('/staff/:id/link', async (c) => {
  const { id } = c.req.param()
  if (!isValidUUID(id)) return c.json({ error: 'Invalid ID' }, 400)

  const { data: userData, error: userError } = await supabase.auth.admin.getUserById(id)
  if (userError || !userData.user?.email) return c.json({ error: 'Staff login not found' }, 404)

  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'recovery',
    email: userData.user.email,
    options: { redirectTo: setPasswordUrl() },
  })
  if (error || !data.properties) {
    logger.error({ error: error?.message }, 'Failed to make sign-in link')
    return c.json({ error: 'Failed to make sign-in link' }, 500)
  }
  return c.json({ link: data.properties.action_link })
})

export default permissions
