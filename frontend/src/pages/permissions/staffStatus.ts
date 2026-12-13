import type { ChipTone } from '@/components/ui/data-table/StatusChip'
import type { TranslationKey } from '@/lib/translations'
import type { StaffStatus } from '@/types'

/** Chip colour and label for each staff login status, shared by the list and the entry page */
export const STAFF_STATUS: Record<StaffStatus, { tone: ChipTone; label: TranslationKey }> = {
  active: { tone: 'mint', label: 'permStatusActive' },
  invited: { tone: 'butter', label: 'permStatusInvited' },
  no_access: { tone: 'gray', label: 'permStatusNoAccess' },
}

export const STAFF_STATUSES: StaffStatus[] = ['active', 'invited', 'no_access']
