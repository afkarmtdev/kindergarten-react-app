import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabaseClient'

const BUCKET = 'resumes'
const EXPIRES_IN = 3600

/**
 * Signed links for the resumes on one page of applications, in one storage call.
 * The bucket is private; a link lasts an hour, and the query refreshes well before that.
 * A path that is already a full URL (older rows) is used as it is.
 */
export function useResumeLinks(paths: (string | null | undefined)[]): Record<string, string> {
  const keys = [...new Set(paths.filter((p): p is string => !!p))].sort()
  const { data } = useQuery({
    queryKey: ['resume-links', keys],
    enabled: keys.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const links: Record<string, string> = {}
      const stored = keys.filter((k) => !k.startsWith('http'))
      for (const k of keys) if (k.startsWith('http')) links[k] = k
      if (stored.length) {
        const { data: signed } = await supabase.storage
          .from(BUCKET)
          .createSignedUrls(stored, EXPIRES_IN)
        for (const s of signed ?? []) if (s.path && s.signedUrl) links[s.path] = s.signedUrl
      }
      return links
    },
  })
  return data ?? {}
}
