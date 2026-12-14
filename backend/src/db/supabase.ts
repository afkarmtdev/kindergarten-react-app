import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL!
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY!

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Missing Supabase environment variables')
}

/** A server client keeps no login of its own: no stored session, no refresh timer. */
const SERVER_AUTH = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

/**
 * The service-role client behind every query. Never sign in on it: supabase-js keeps a
 * signed-in session and sends its token instead of the secret key, so every query after
 * that runs as the user who signed in, under RLS, and finds nothing in the staff tables.
 */
export const supabase = createClient(supabaseUrl, supabaseSecretKey, { auth: SERVER_AUTH })

/** A fresh client for one password sign-in, dropped after, so its session never reaches `supabase`. */
export function createAuthClient() {
  return createClient(supabaseUrl, supabaseSecretKey, { auth: SERVER_AUTH })
}
