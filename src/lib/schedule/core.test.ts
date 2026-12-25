import { describe, expect, it } from 'vitest'
import { canStartNow, kyivToUtc, lengthLabel, occurrences, slotProblem, upcoming, weekdayOf } from './core'

const slot = (o: Partial<Parameters<typeof occurrences>[0][number]> = {}) => ({ id: 's', weekday: 1, startTime: '15:00', endTime: '16:00', startsOn: null, endsOn: null, ...o })

describe('schedule core', () => {
  it('converts Kyiv time in winter and summer', () => {
    expect(kyivToUtc('2026-12-28', '15:00').toISOString()).toBe('2026-12-28T13:00:00.000Z')
    expect(kyivToUtc('2026-07-06', '15:00').toISOString()).toBe('2026-07-06T12:00:00.000Z')
  })
  it('knows weekdays', () => {
    expect(weekdayOf('2026-12-28')).toBe(1)
    expect(weekdayOf('2027-01-03')).toBe(7)
  })
  it('lists lessons of the coming days in order and respects the start date', () => {
    const occ = occurrences([slot(), slot({ id: 'w', weekday: 3, startTime: '12:00', endTime: '13:30' }), slot({ id: 'late', startsOn: '2027-01-04' })], '2026-12-28', 7)
    expect(occ.map(o => [o.slotId, o.date])).toEqual([['s', '2026-12-28'], ['w', '2026-12-30']])
  })
  it('drops a lesson that is over and offers Start from 30 minutes before', () => {
    const now = new Date('2026-12-28T13:40:00Z') // 15:40 Kyiv
    const next = upcoming([slot()], now, 8)
    expect(next[0].date).toBe('2026-12-28')
    expect(canStartNow(next[0], now)).toBe(true)
    expect(canStartNow(next[0], new Date('2026-12-28T12:20:00Z'))).toBe(false)
    expect(upcoming([slot()], new Date('2026-12-28T14:10:00Z'), 8)[0].date).toBe('2027-01-04')
  })
  it('checks the form', () => {
    expect(slotProblem({ weekdays: [], startTime: '15:00', endTime: '16:00' })).toMatch(/day/)
    expect(slotProblem({ weekdays: [1], startTime: '16:00', endTime: '15:00' })).toMatch(/after/)
    expect(slotProblem({ weekdays: [1, 3], startTime: '12:00', endTime: '13:30' })).toBeNull()
    expect(lengthLabel('12:00', '13:30')).toBe('1 h 30 min')
    expect(slotProblem({ weekdays: [], startTime: '10:00', endTime: '11:00', once: '2027-01-05' })).toBeNull()
  })
  it('a one-off lesson happens once', () => {
    const one = slot({ weekday: 2, startsOn: '2026-12-29', endsOn: '2026-12-29' })
    expect(occurrences([one], '2026-12-28', 14).map(o => o.date)).toEqual(['2026-12-29'])
  })
})

describe('cancel and move one date (148)', () => {
  it('cancels, moves within and into the window, and drops what is over', async () => {
    const { applyChanges, upcoming: up, moveProblem } = await import('./core')
    const slots = [slot()] // Mondays 15:00–16:00
    const now = new Date('2026-12-27T10:00:00Z') // Sunday
    const occ = up(slots, now, 14) // 28 Dec, 4 Jan
    const cancelled = applyChanges(slots, occ, [{ slotId: 's', date: '2026-12-28', cancelled: true, movedOn: null, movedStart: null, movedEnd: null }], now)
    expect(cancelled[0]).toMatchObject({ date: '2026-12-28', cancelled: true })
    expect(canStartNow(cancelled[0], new Date('2026-12-28T13:10:00Z'))).toBe(false)
    const moved = applyChanges(slots, occ, [{ slotId: 's', date: '2026-12-28', cancelled: false, movedOn: '2026-12-29', movedStart: '17:00', movedEnd: '18:00' }], now)
    expect(moved[0]).toMatchObject({ date: '2026-12-28', start: '2026-12-29T15:00:00.000Z', movedFrom: '2026-12-28T13:00:00.000Z' })
    // a lesson of 21 Dec (past) moved to 30 Dec comes into the window
    const pulled = applyChanges(slots, occ, [{ slotId: 's', date: '2026-12-21', cancelled: false, movedOn: '2026-12-30', movedStart: '10:00', movedEnd: '11:00' }], now)
    expect(pulled.map(o => o.date)).toEqual(['2026-12-28', '2026-12-21', '2027-01-04'])
    expect(moveProblem({ date: '2026-12-26', startTime: '10:00', endTime: '11:00' }, now)).toMatch(/over/)
    expect(moveProblem({ date: '2026-12-29', startTime: '10:00', endTime: '11:00' }, now)).toBeNull()
  })
})
