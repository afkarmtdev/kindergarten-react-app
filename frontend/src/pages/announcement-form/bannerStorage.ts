import { supabase } from '@/lib/supabaseClient'

/** Public bucket for announcement banners (16:9 JPEGs, cropped and compressed before upload) */
export const BANNER_BUCKET = 'announcement-banners'

/** Path of a banner inside the bucket, or '' for a link that is not one of ours */
export function bannerPath(url: string | null | undefined): string {
  if (!url) return ''
  return url.split(`/${BANNER_BUCKET}/`)[1]?.split('?')[0] ?? ''
}

/** Delete a banner file. Best effort: a file left behind only costs storage */
export async function removeBanner(url: string | null | undefined): Promise<void> {
  const path = bannerPath(url)
  if (path) await supabase.storage.from(BANNER_BUCKET).remove([path])
}
