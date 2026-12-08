import type { OperatingHours } from '@/types'

/**
 * Only the official "Share > Embed a map" src is allowed into the Find Us iframe;
 * anything else the school pastes is dropped.
 */
export function safeMapEmbedUrl(url: string): string {
  return url.startsWith('https://www.google.com/maps/embed') ? url : ''
}

/**
 * Whether the Find Us band has anything to show. LandingPage needs the same
 * answer to paint the wave above it (sky when it shows, footer when it does not).
 */
export function hasLocationContent(info: {
  address: string
  phone: string
  email: string
  operatingHours: OperatingHours | null
  googleMapsEmbedUrl: string
}): boolean {
  return !!(
    info.address ||
    info.phone ||
    info.email ||
    info.operatingHours ||
    safeMapEmbedUrl(info.googleMapsEmbedUrl)
  )
}
