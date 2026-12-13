import type { ChipTone } from '@/components/ui/data-table/chipTones'
import type { TranslationKey } from '@/lib/translations'
import type { InquiryStatus } from '@/types'

export const INQUIRY_STATUSES: InquiryStatus[] = ['new', 'contacted', 'enrolled', 'closed']

export const INQUIRY_STATUS: Record<InquiryStatus, { label: TranslationKey; tone: ChipTone }> = {
  new: { label: 'inquiry_new', tone: 'sky' },
  contacted: { label: 'inquiry_contacted', tone: 'butter' },
  enrolled: { label: 'inquiry_enrolled', tone: 'mint' },
  closed: { label: 'inquiry_closed', tone: 'gray' },
}

/** wa.me link for a phone number as typed. A local "012..." number is read as Malaysian. */
export function whatsappLink(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits.startsWith('0') ? `6${digits}` : digits}`
}
