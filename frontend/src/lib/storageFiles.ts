import { supabase } from '@/lib/supabaseClient'

/** Path of a file inside a public bucket, or '' for a link that is not one of the bucket's */
export function storagePath(bucket: string, url: string | null | undefined): string {
  if (!url) return ''
  return url.split(`/${bucket}/`)[1]?.split('?')[0] ?? ''
}

/** Delete a file by its public link. Best effort: a file left behind only costs storage */
export async function removeStorageFile(
  bucket: string,
  url: string | null | undefined
): Promise<void> {
  const path = storagePath(bucket, url)
  if (path) await supabase.storage.from(bucket).remove([path])
}
