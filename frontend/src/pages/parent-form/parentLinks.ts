import type { ParentChild, ParentRelationship } from '@/types'

export interface LinkChanges {
  /** New children, and children whose relationship changed (the API upserts the link) */
  link: { studentId: string; relationship: ParentRelationship }[]
  /** Student ids taken off the list */
  unlink: string[]
}

/** What saving the children list has to send, given the list the parent was loaded with. */
export function diffChildLinks(before: ParentChild[], after: ParentChild[]): LinkChanges {
  const was = new Map(before.map((c) => [c.id, c.relationship]))
  const kept = new Set(after.map((c) => c.id))
  return {
    link: after
      .filter((c) => was.get(c.id) !== c.relationship)
      .map((c) => ({ studentId: c.id, relationship: c.relationship })),
    unlink: before.filter((c) => !kept.has(c.id)).map((c) => c.id),
  }
}
