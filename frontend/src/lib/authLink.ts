export type AuthLink =
  | { ok: true; type: 'invite' | 'recovery'; access_token: string; refresh_token: string }
  | { ok: false }

/**
 * Read an invite or password-reset link's tokens from the URL hash Supabase redirects to
 * (#access_token=...&refresh_token=...&type=invite). An error hash (an expired or used link),
 * another link type, or no hash at all is not a usable link.
 */
export function parseAuthLink(hash: string): AuthLink {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  if (p.get('error') || p.get('error_code')) return { ok: false }
  const type = p.get('type')
  const access_token = p.get('access_token')
  const refresh_token = p.get('refresh_token')
  if (!access_token || !refresh_token) return { ok: false }
  if (type !== 'invite' && type !== 'recovery') return { ok: false }
  return { ok: true, type, access_token, refresh_token }
}
