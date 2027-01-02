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
    expect(slotProblem({ weekdays: [], startTime: '15:00', endTime: '16:00' })).toMatch(/день/)
    expect(slotProblem({ weekdays: [1], startTime: '16:00', endTime: '15:00' })).toMatch(/після/)
    expect(slotProblem({ weekdays: [1, 3], startTime: '12:00', endTime: '13:30' })).toBeNull()
    expect(lengthLabel('12:00', '13:30')).toBe('1 h 30 min')
    expect(slotProblem({ weekdays: [], startTime: '10:00', endTime: '11:00', once: '2027-01-05' })).toBeNull()
  })
  it('a one-off lesson happens once', () => {
    const one = slot({ weekday: 2, startsOn: '2026-12-29', endsOn: '2026-12-29' })
    expect(occurrences([one], '2026-12-28', 14).map(o => o.date)).toEqual(['2026-12-29'])
  })
})

describe('«Перенесено»', () => {
  it('marks one date, keeps the rest and offers no Start', async () => {
    const { markMoved, upcoming: up } = await import('./core')
    const now = new Date('2026-12-27T10:00:00Z')
    const occ = markMoved(up([slot()], now, 14), new Set(['s:2026-12-28']))
    expect(occ.map(o => [o.date, !!o.cancelled])).toEqual([['2026-12-28', true], ['2027-01-04', false]])
    expect(canStartNow(occ[0], new Date('2026-12-28T13:10:00Z'))).toBe(false)
  })
})

describe('didn’t take place', () => {
  it('lists past lessons with no member result in their time', async () => {
    const { notHeld, pastOccurrences, markMoved } = await import('./core')
    const now = new Date('2027-01-05T10:00:00Z') // Tuesday
    const past = pastOccurrences([slot()], now, 7) // Mon 4 Jan 15:00–16:00 (13:00–14:00 UTC)
    expect(past.map(o => o.date)).toEqual(['2027-01-04'])
    const members = new Map([['s', ['a', 'b']]])
    expect(notHeld(past, members, [])).toHaveLength(1)
    expect(notHeld(past, members, [{ studentId: 'b', at: '2027-01-04T13:05:00Z' }])).toHaveLength(0)
    expect(notHeld(past, members, [{ studentId: 'x', at: '2027-01-04T13:05:00Z' }])).toHaveLength(1)
    expect(notHeld(past, members, [{ studentId: 'a', at: '2027-01-03T13:05:00Z' }])).toHaveLength(1)
    expect(notHeld(markMoved(past, new Set(['s:2027-01-04'])), members, [])).toHaveLength(0)
  })
})

describe('pause', () => {
  it('covers dates from its start to its end, or on and on', async () => {
    const { pausedOn, pauseActive } = await import('./core')
    expect(pausedOn('2027-01-04', { from: '2027-01-01', until: '2027-01-10' })).toBe(true)
    expect(pausedOn('2027-01-11', { from: '2027-01-01', until: '2027-01-10' })).toBe(false)
    expect(pausedOn('2026-12-30', { from: '2027-01-01', until: null })).toBe(false)
    expect(pausedOn('2027-06-01', { from: '2027-01-01', until: null })).toBe(true)
    expect(pauseActive({ from: '2027-01-01', until: '2027-01-10' }, '2027-01-11')).toBe(false)
    expect(pauseActive(null, '2027-01-11')).toBe(false)
  })
})
