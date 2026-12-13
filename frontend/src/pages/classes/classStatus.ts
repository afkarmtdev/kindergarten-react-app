import type { ChipTone } from '@/components/ui/data-table/StatusChip'
import type { TranslationKey } from '@/lib/translations'
import type { ClassStatus } from '@/types'

/**
 * Chip tone and label per class status, shared by the table and the entry page. The stored
 * value `graduated` means the batch is closed for its year, not that its students left.
 */
export const CLASS_STATUS: Record<ClassStatus, { tone: ChipTone; label: TranslationKey }> = {
  active: { tone: 'mint', label: 'classOpen' },
  graduated: { tone: 'lavender', label: 'classClosed' },
}

export const CLASS_STATUSES: ClassStatus[] = ['active', 'graduated']
