import type { ChipTone } from '@/components/ui/data-table/StatusChip'
import type { TranslationKey } from '@/lib/translations'
import type { StudentStatus } from '@/types'

/** Chip colour and label for each student status, shared by the table and the entry page */
export const STUDENT_STATUS: Record<StudentStatus, { tone: ChipTone; label: TranslationKey }> = {
  active: { tone: 'mint', label: 'statusActive' },
  graduated: { tone: 'lavender', label: 'statusGraduated' },
  inactive: { tone: 'gray', label: 'statusInactive' },
}

export const STUDENT_STATUSES: StudentStatus[] = ['active', 'graduated', 'inactive']
