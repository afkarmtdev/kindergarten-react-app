import type { TranslationKey } from '@/lib/translations'
import type { ParentRelationship } from '@/types'

export const RELATIONSHIPS: ParentRelationship[] = ['parent', 'guardian', 'step_parent', 'other']

/** Translation key for each way a parent record can be related to a child */
export const RELATIONSHIP_LABEL: Record<ParentRelationship, TranslationKey> = {
  parent: 'parent',
  guardian: 'guardian',
  step_parent: 'stepParent',
  other: 'other',
}
