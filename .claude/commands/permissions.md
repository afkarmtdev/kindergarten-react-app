TRIGGER when: user mentions permissions, roles, role permissions, superadmin, teacher or staff role, custom role, staff accounts, invite staff, sign-in link, set password, "no access", 403 from the API, PermissionsPage, RoleFormPage, StaffFormPage, SetPasswordPage, RequireAccess, useAccess, useCan, accessRules, permissionMiddleware, staffAccess, the roles, role_permissions or staff_accounts tables, or adding a new admin module, route or page (it needs a permission rule).

# permissions — Roles, grants and staff logins

Who can see and change what in the admin. Three system roles (Superadmin, Teacher, Staff) plus custom roles; each role has View/Create/Edit/Delete per module. The API denies by default; the UI hides what the API would refuse. Only a superadmin sees the Permissions page (staff logins) and the Roles page (`/admin/roles`).

---

## Files

| Layer    | File                                                                             | Role                                                                                                                |
| -------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| DB       | `supabase/migrations/20261213120000_staff_roles_permissions.sql`                 | Tables, seeds, superadmin backfill, `staff_can()`, RLS hardening                                                    |
| DB       | `supabase/migrations/20261213130000_storage_policies_by_role.sql`                | Storage writes and private reads gated per bucket by `staff_can()`                                                  |
| Types    | `packages/types/index.ts`                                                        | `PERMISSION_MODULES`, `MODULE_ACTIONS` (runtime constants), `Role`, `StaffAccount`, `StaffAccess`                   |
| Backend  | `backend/src/lib/accessRules.ts`                                                 | Method + path to requirement; `resolveRequirement`, `isAllowed`, `MOUNTED_PREFIXES`                                 |
| Backend  | `backend/src/lib/permissions.ts`                                                 | Grant maps: empty, full, `normalisePermissionMap`, rows to map and back                                             |
| Backend  | `backend/src/lib/staffAccess.ts`                                                 | `loadStaffAccess(userId)` with a 30 s cache, `clearStaffAccessCache()`                                              |
| Backend  | `backend/src/lib/staffAccounts.ts`                                               | Merge auth users with `staff_accounts`, status, in-memory search and paging                                         |
| Backend  | `backend/src/middleware/permission.ts`                                           | 401 / 403 / 500, sets `c.get('staffAccess')`                                                                        |
| Backend  | `backend/src/routes/access.ts`, `routes/permissions.ts`                          | `GET /api/access/me`; roles and staff CRUD, invite, sign-in link                                                    |
| Frontend | `hooks/useAccess.ts`                                                             | `useAccess()` (`can`, `isSuperadmin`, `hasRole`), `useCan(module)`                                                  |
| Frontend | `components/layout/RequireAccess.tsx`, `AdminHome.tsx`, `pages/NoAccessPage.tsx` | Route guard, `/admin` index redirect, no-access card                                                                |
| Frontend | `lib/adminModules.ts`, `lib/permissionModules.ts`, `lib/roleLabel.ts`            | Path to module, grid labels and toggle rules, translated role names                                                 |
| Frontend | `pages/permissions/`, `pages/roles/`, `pages/role-form/`, `pages/staff-form/`    | Staff list, Roles list (each a DataTable page), role entry page with `PermissionGrid`, staff invite/edit entry page |
| Frontend | `pages/SetPasswordPage.tsx`, `lib/authLink.ts`, `lib/supabaseClient.ts`          | Public `/admin/set-password`; `AUTH_LINK_HASH` captured before supabase-js reads the hash                           |

---

## Data flow

1. `authMiddleware` sets `user`. A second `app.use('/api/*')` in `index.ts` (skips `/api/portal/`) runs `permissionMiddleware`.
2. The middleware strips `/api`, calls `resolveRequirement(method, path)`, loads the caller's role and grants (`loadStaffAccess`, cached 30 s per user), and returns 403 `You do not have permission to do this` when `isAllowed` says no.
3. Requirement kinds: `self` (`GET /access/me`), `staff` (any role: the student and class pickers, `/school-info`), `superadmin` (all of `/permissions`), `any: [module, action][]`. Superadmin passes everything. No rule, or no role, is denied.
4. Without a special rule the prefix decides the module and the method the action: GET/HEAD view, POST create, PUT/PATCH edit, DELETE delete.
5. Frontend: `useAccess()` fetches `/api/access/me` (`['access', 'me', userId]`, refetch on focus). `App.tsx` wraps every admin route with `adminPage(page, guard)`; `AdminLayout` and `CommandPalette` hide modules without view; pages hide buttons per action with `useCan(module)`.
6. Invites: `auth.admin.generateLink({ type: 'invite' })`, the link comes back to the UI (copy or WhatsApp) instead of email. "New sign-in link" is `type: 'recovery'`. Both land on `${FRONTEND_URL}/admin/set-password`.

---

## Gotchas

- **Deny by default.** A new route prefix with no entry in `PREFIX_MODULES` (or a special rule) is 403 for everyone but superadmin. `accessRules.test.ts` reads `index.ts` and fails when a mounted prefix has no rule; add the rule, do not loosen the test.
- **New module**: add it to `PERMISSION_MODULES` and `MODULE_ACTIONS` (types), `PREFIX_MODULES` (backend), `ROUTE_MODULES` and the labels/hints/groups in `permissionModules.ts` (frontend), translations in both languages, and a guard in `App.tsx`. Existing roles get no grant for it until a superadmin ticks it.
- **Actions that do not fit the method** need a special rule (for example `POST /attendance` is `attendance.edit`, `PUT /fees/:id/payment` is `fees.edit`). Order matters: first match wins.
- **Grant rules** live twice and must agree: `normalisePermissionMap` (API) and `toggleAction` (grid). Create, edit or delete turns view on; actions outside `MODULE_ACTIONS` are forced off.
- **Superadmin has no `role_permissions` rows**; its grid is read-only and `PUT /roles/:id` refuses it. System roles keep their name; only grants change.
- **Cache**: grants are cached 30 s per user in the API process; every write in `routes/permissions.ts` clears it. A role change on another instance takes up to 30 s.
- **Supabase join shape**: `staff_accounts -> roles` is typed as an array by supabase-js. Use `joinedOne()`; do not cast.
- **Set-password race**: supabase-js consumes the URL hash on load and may sign in with it, or keep the admin who is already signed in. `AUTH_LINK_HASH` is read at module load in `supabaseClient.ts`, and the page calls `setSession` with the link's own tokens before `updateUser`, so it never changes the wrong account's password.
- **Never sign in on the shared `supabase` client** (`db/supabase.ts`). supabase-js keeps the session and sends that user's JWT instead of the secret key, so every backend query runs as the user under RLS and `loadStaffAccess` finds no staff row (`NO_ACCESS`, cached 30 s, then held 60 s by the frontend's `staleTime`). `POST /auth/login` uses `createAuthClient()`, a throwaway client; the test mock has no `signInWithPassword` on the shared client so a regression fails the tests.
- **RLS**: the migration dropped every `authenticated`-only table policy, so the browser cannot read tables with the publishable key. Attendance Realtime uses `staff_can('attendance', 'view')`. A new table that the frontend must read directly needs its own policy through `staff_can`.
- **Storage** (the browser uploads with the user's JWT): each bucket maps to a module in `20261213130000`. Upload and overwrite need create or edit, remove needs edit or delete (replacing a photo removes the old file), and the private buckets (`payment-proofs`: fees, `resumes`: careers) need view to read or sign a URL. Settings buckets (`school-media`, `school-logo`) need settings edit. The public form's resume upload under `applications/` stays open to anyone. A new bucket needs a row in that mapping, in a new migration that repeats it.
- **Student timeline** filters each source by the viewer's view grant (`routes/students.ts`), so a teacher without fees view does not see fee events.
- **Grid alignment**: `TableCheckbox` is a `flex` button, so a cell's `text-center` does not centre it. `PermissionGrid` wraps every box in `flex justify-center`; the All header carries an 18 px spacer so its label sits on the action labels' line.

---

## Open issues

- Incidents table keeps its Actions column header when the viewer has no edit or delete.
- Classes empty-state text still invites "add a class" for view-only roles.
- Link expiry follows the Supabase OTP expiry setting (Auth > Providers > Email).

---

## Change log

- 2026-12-13: Module built: roles with View/Create/Edit/Delete per module, staff invite by link, full server check, RLS hardening. Existing logins backfilled as superadmin.
- 2026-12-13: Storage locked down by role: each bucket gated on its module (`20261213130000`); was open to any signed-in login.
- 2026-12-14: Fixed admins opening with no permissions after login: `/auth/login` signed in on the shared service-role client, so the API queried as that user and RLS hid `staff_accounts`. Login now uses `createAuthClient()`.
- 2026-12-14: Role grid checkboxes centred under their column headers (they sat at the left edge of each cell).
- 2026-12-14: Roles moved from a Permissions tab to its own sidebar page: `/admin/roles`, `/admin/roles/new`, `/admin/roles/:id/edit`, still superadmin only (`SUPERADMIN_PATHS` in `adminModules.ts`). `/admin/permissions?tab=roles` redirects there. API paths stay under `/api/permissions/roles`.
