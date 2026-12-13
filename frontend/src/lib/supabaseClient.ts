import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

/**
 * The URL hash as the page loaded, read before the client below consumes it: an invite or
 * password-reset link lands on /admin/set-password with its tokens (or an error) here, and
 * supabase-js strips them from the URL once it has signed the link's user in.
 */
export const AUTH_LINK_HASH = typeof window === 'undefined' ? '' : window.location.hash

// Browser-side Supabase client — used for Storage uploads only.
// All database operations go through the backend API (api.ts).
export const supabase = createClient(supabaseUrl, supabasePublishableKey)
