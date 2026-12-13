// Pure logic for "Start new year": which batches to create, where each closing batch is
// suggested to go, the plans sent to the API and the head counts shown before confirming.

import type { ClassLevel, ClassRoom, RolloverPlan } from '@/types'

export const GRADUATE = 'graduate'
export const LEAVE = 'leave'

/** A batch about to be created in the new year, copied from one of this year's. */
export interface DraftBatch {
  /** The id of the batch it was copied from */
  key: string
  include: boolean
  name: string
  level: ClassLevel | null
  teacher_id: string | null
  teacher_name: string
  /** The copied batch named its teacher by hand, so that name stays a choice */
  typed_teacher: boolean
  capacity: number
}

/** Student id to destination, for the children who do not follow their class. */
export type Exceptions = Record<string, string>

const lower = (name: string) => name.trim().toLowerCase()

/** This year's batches that have no batch of the same name in the new year yet. */
export function missingBatches(source: ClassRoom[], targets: ClassRoom[]): DraftBatch[] {
  const taken = new Set(targets.map((cls) => lower(cls.name)))
  const drafts: DraftBatch[] = []
  for (const cls of source) {
    if (taken.has(lower(cls.name))) continue
    taken.add(lower(cls.name))
    drafts.push({
      key: cls.id,
      include: true,
      name: cls.name,
      level: cls.level ?? null,
      teacher_id: cls.teacher_id ?? null,
      teacher_name: cls.teacher_name,
      typed_teacher: !cls.teacher_id,
      capacity: cls.capacity,
    })
  }
  return drafts
}

const LAST_LEVEL: ClassLevel = 6

/**
 * Where each closing batch probably goes: the top level graduates, any other level moves
 * to a new-year batch one level up. Several batches of one level are spread over the
 * batches above in name order. A batch with no level, or with nothing above it, is left
 * for the admin to choose ('' = not chosen).
 */
export function suggestDestinations(
  source: ClassRoom[],
  targets: ClassRoom[]
): Record<string, string> {
  const byName = (a: ClassRoom, b: ClassRoom) => a.name.localeCompare(b.name)
  const out: Record<string, string> = {}
  const seen: Record<number, number> = {}
  for (const cls of [...source].sort(byName)) {
    if (!cls.level) {
      out[cls.id] = ''
    } else if (cls.level >= LAST_LEVEL) {
      out[cls.id] = GRADUATE
    } else {
      const above = targets.filter((target) => target.level === cls.level! + 1).sort(byName)
      const n = seen[cls.level] ?? 0
      seen[cls.level] = n + 1
      out[cls.id] = above.length > 0 ? above[n % above.length].id : ''
    }
  }
  return out
}

/** Exceptions that really differ from where the class is going. */
function realExceptions(destination: string, exceptions: Exceptions | undefined) {
  return Object.entries(exceptions ?? {}).filter(([, to]) => to !== destination)
}

export function buildPlans(
  source: ClassRoom[],
  destinations: Record<string, string>,
  exceptions: Record<string, Exceptions>
): RolloverPlan[] {
  return source.map((cls) => {
    const to = destinations[cls.id] ?? ''
    const ex = realExceptions(to, exceptions[cls.id]).map(([student_id, dest]) => ({
      student_id,
      to: dest,
    }))
    return ex.length > 0 ? { class_id: cls.id, to, exceptions: ex } : { class_id: cls.id, to }
  })
}

export interface RolloverTally {
  moved: number
  graduated: number
  left: number
  /** New-year batch id to the number of students arriving */
  incoming: Record<string, number>
}

/** Head counts for the summary, from each batch's student_count and its exceptions. */
export function tallyRollover(
  source: ClassRoom[],
  destinations: Record<string, string>,
  exceptions: Record<string, Exceptions>
): RolloverTally {
  const tally: RolloverTally = { moved: 0, graduated: 0, left: 0, incoming: {} }
  const add = (to: string, n: number) => {
    if (n <= 0 || to === '') return
    if (to === GRADUATE) tally.graduated += n
    else if (to === LEAVE) tally.left += n
    else {
      tally.moved += n
      tally.incoming[to] = (tally.incoming[to] ?? 0) + n
    }
  }
  for (const cls of source) {
    const to = destinations[cls.id] ?? ''
    const ex = realExceptions(to, exceptions[cls.id])
    add(to, (cls.student_count ?? 0) - ex.length)
    for (const [, dest] of ex) add(dest, 1)
  }
  return tally
}
