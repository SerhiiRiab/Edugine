import { describe, expect, it } from 'vitest'
import { addMinutes, dateLabel, kyivIso, kyivParts, minutesBetween, monthGrid, quickDates, timeSlots } from './date-time-core'

describe('monthGrid', () => {
  it('starts on Monday and fills whole weeks', () => {
    const jan = monthGrid(2027, 0)
    expect(jan[0][0]).toBe('2026-12-28')
    expect(jan[0][4]).toBe('2027-01-01')
    expect(jan.every(w => w.length === 7)).toBe(true)
    expect(jan.at(-1)![6]).toBe('2027-01-31')
    expect(monthGrid(2021, 1).length).toBe(4)
  })
})

describe('quickDates', () => {
  it('gives today, tomorrow, next Monday', () => {
    expect(quickDates('2027-01-02').map(q => q.date)).toEqual(['2027-01-02', '2027-01-03', '2027-01-04'])
    expect(quickDates('2027-01-04')[2].date).toBe('2027-01-11')
  })
})

describe('times', () => {
  it('lists every 15 minutes and adds lengths', () => {
    expect(timeSlots('09:00', '10:00')).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00'])
    expect(timeSlots().length).toBe(61)
    expect(addMinutes('15:00', 90)).toBe('16:30')
    expect(addMinutes('23:30', 60)).toBe('23:59')
    expect(minutesBetween('15:00', '15:45')).toBe(45)
  })
})

describe('Kyiv conversion', () => {
  it('round-trips a trial time in Kyiv, winter and summer', () => {
    expect(kyivIso('2027-01-10', '15:00')).toBe('2027-01-10T13:00:00.000Z')
    expect(kyivIso('2027-07-10', '15:00')).toBe('2027-07-10T12:00:00.000Z')
    expect(kyivParts('2027-07-10T12:00:00.000Z')).toEqual({ date: '2027-07-10', time: '15:00' })
    expect(kyivIso('', '15:00')).toBe('')
    expect(kyivParts(null)).toEqual({ date: '', time: '' })
    expect(dateLabel('2027-01-04')).toBe(new Date('2027-01-04T12:00:00Z').toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }))
  })
})
