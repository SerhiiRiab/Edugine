// The company HR report (stage 16). Pure rules, tested. What an HR person
// sees per employee: attendance, homework, level at the start and now,
// skills closed. Never test answers, staff notes or the vocabulary.

export const HR_PERIODS = [30, 90, 365] as const
export type HrPeriod = typeof HR_PERIODS[number]

export const readPeriod = (v: unknown): HrPeriod => {
  const n = Number(v)
  return (HR_PERIODS as readonly number[]).includes(n) ? (n as HrPeriod) : 30
}

/** Whole percent, or null when there is nothing to count. */
export const pct = (part: number, whole: number): number | null => (whole > 0 ? Math.round((Math.min(part, whole) / whole) * 100) : null)

/** Skills the employee closed in the period: node codes that became «knows»
 *  from another state (the latest change per code must still be «knows»). */
export function closedSkills(history: { code: string; state: string; prevState: string | null; at: string }[], since: string): number {
  const latest = new Map<string, { state: string; closedInPeriod: boolean }>()
  for (const h of [...history].sort((a, b) => a.at.localeCompare(b.at))) {
    const prev = latest.get(h.code)
    const closes = h.state === 'knows' && h.prevState !== 'knows' && h.at >= since
    latest.set(h.code, { state: h.state, closedInPeriod: closes || (!!prev?.closedInPeriod && h.state === 'knows') })
  }
  return [...latest.values()].filter(v => v.state === 'knows' && v.closedInPeriod).length
}

export interface HrEmployee {
  id: string
  name: string
  /** «Group «B1 managers»», «One to one». */
  learns: string[]
  lessons: { planned: number; attended: number }
  homework: { given: number; done: number; score: number | null }
  levelStart: string | null
  levelNow: string | null
  skills: { known: number; closed: number }
}

/** The numbers on top of the report. */
export function hrSummary(rows: HrEmployee[]) {
  const planned = rows.reduce((n, r) => n + r.lessons.planned, 0)
  const attended = rows.reduce((n, r) => n + Math.min(r.lessons.attended, r.lessons.planned), 0)
  const given = rows.reduce((n, r) => n + r.homework.given, 0)
  const done = rows.reduce((n, r) => n + r.homework.done, 0)
  return {
    employees: rows.length,
    attendance: pct(attended, planned),
    homework: pct(done, given),
    closed: rows.reduce((n, r) => n + r.skills.closed, 0),
    levelUp: rows.filter(r => r.levelStart && r.levelNow && r.levelNow > r.levelStart).length,
  }
}
