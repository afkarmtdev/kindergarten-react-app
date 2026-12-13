// Pure rules for class batches (one classroom row per academic year) and the year rollover.

export interface RolloverException {
  student_id: string
  /** 'graduate', 'leave', or the id of a batch in the new year */
  to: string
}

export interface RolloverPlan {
  class_id: string
  /** 'graduate', or the id of a batch in the new year */
  to: string
  exceptions?: RolloverException[]
}

/**
 * Why a set of plans cannot run, or null when it can. The database function checks that
 * the classes exist; this catches what it cannot report clearly.
 */
export function rolloverPlanError(plans: RolloverPlan[]): string | null {
  const sources = new Set<string>()
  for (const plan of plans) {
    if (sources.has(plan.class_id)) return 'A class is listed twice'
    sources.add(plan.class_id)
  }
  const students = new Set<string>()
  for (const plan of plans) {
    if (plan.to === 'leave') return 'A whole class cannot be marked as leaving'
    if (sources.has(plan.to)) return 'A class being closed cannot receive students'
    for (const ex of plan.exceptions ?? []) {
      if (sources.has(ex.to)) return 'A class being closed cannot receive students'
      if (students.has(ex.student_id)) return 'A student is listed twice'
      students.add(ex.student_id)
    }
  }
  return null
}

/**
 * The year the school is running: the saved setting, else the newest year with an active
 * batch, else the calendar year. `years` lists every year that has a batch, plus the
 * current one, newest first.
 */
export function resolveYears(
  saved: string | null | undefined,
  batches: { academic_year: string; status: string }[],
  calendarYear: number
): { current: string; years: string[] } {
  const activeYears = batches.filter((b) => b.status === 'active').map((b) => b.academic_year)
  const current = saved || [...activeYears].sort().pop() || String(calendarYear)
  const years = [...new Set([...batches.map((b) => b.academic_year), current])].sort().reverse()
  return { current, years }
}
