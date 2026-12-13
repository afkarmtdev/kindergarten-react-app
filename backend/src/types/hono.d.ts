import type { User } from '@supabase/supabase-js'
import type { StaffAccess } from '@kindergarten/types'

// Types for the values middleware puts on the Hono context, so c.get() / c.set() are checked
declare module 'hono' {
  interface ContextVariableMap {
    user: User // middleware/auth.ts (admin routes)
    parentId: string // middleware/parentAuth.ts (portal routes)
    parentChildIds: string[] // middleware/parentAuth.ts: linked, non-deleted children
    staffAccess: StaffAccess // middleware/permission.ts: the admin's role and grants
  }
}
