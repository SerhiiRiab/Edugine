import { describe, expect, it } from 'vitest'
import { closedSkills, hrSummary, pct, readPeriod, type HrEmployee } from './report-core'

describe('HR report (16)', () => {
  it('reads the period and percentages', () => {
    expect(readPeriod('90')).toBe(90)
    expect(readPeriod('7')).toBe(30)
    expect(pct(3, 4)).toBe(75)
    expect(pct(5, 4)).toBe(100)
    expect(pct(0, 0)).toBeNull()
  })
  it('counts skills closed in the period that are still known', () => {
    const h = [
      { code: 'G1.1', state: 'knows', prevState: 'border', at: '2027-01-10' },
      { code: 'G1.2', state: 'knows', prevState: 'fog', at: '2026-11-01' }, // before the period
      { code: 'G1.3', state: 'knows', prevState: 'passive', at: '2027-01-05' },
      { code: 'G1.3', state: 'fading', prevState: 'knows', at: '2027-01-20' }, // lost again
      { code: 'G1.4', state: 'knows', prevState: null, at: '2027-01-06' },
    ]
    expect(closedSkills(h, '2027-01-01')).toBe(2)
  })
  it('sums the company', () => {
    const e = (o: Partial<HrEmployee>): HrEmployee => ({ id: 'x', name: 'x', learns: [], lessons: { planned: 4, attended: 3 }, homework: { given: 2, done: 1, score: 80 }, levelStart: 'A2', levelNow: 'B1', skills: { known: 10, closed: 2 }, ...o })
    const s = hrSummary([e({}), e({ lessons: { planned: 4, attended: 6 }, levelNow: 'A2' })])
    expect(s).toEqual({ employees: 2, attendance: 88, homework: 50, closed: 4, levelUp: 1 })
  })
})
