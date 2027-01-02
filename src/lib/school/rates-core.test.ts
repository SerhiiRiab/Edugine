import { describe, expect, it } from 'vitest'
import { money, newestFirst, parseAmount, rateOn, rateProblem, type RateRow } from './rates-core'

const rows: RateRow[] = [
  { from: '2027-01-01', teacherRate: 300, clientPrice: 500, currency: 'UAH' },
  { from: '2027-02-01', teacherRate: 350, clientPrice: 600, currency: 'UAH' },
]

describe('rateOn', () => {
  it('takes the latest change on or before the lesson date', () => {
    expect(rateOn(rows, '2026-12-31')).toBeNull()
    expect(rateOn(rows, '2027-01-01')?.teacherRate).toBe(300)
    expect(rateOn(rows, '2027-01-31')?.clientPrice).toBe(500)
    expect(rateOn(rows, '2027-02-01')?.teacherRate).toBe(350)
    expect(rateOn([...rows].reverse(), '2027-03-10')?.clientPrice).toBe(600)
  })
})

describe('parseAmount', () => {
  it('reads sums with a dot or a comma', () => {
    expect(parseAmount('350')).toBe(350)
    expect(parseAmount(' 350,50 ')).toBe(350.5)
    expect(parseAmount('1 200')).toBe(1200)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount(null)).toBeNull()
    expect(parseAmount('-5')).toBeNaN()
    expect(parseAmount('12.345')).toBeNaN()
    expect(parseAmount('abc')).toBeNaN()
  })
})

describe('rateProblem', () => {
  const ok = { from: '2027-01-02', teacherRate: '300', clientPrice: '500', currency: 'UAH' }
  it('accepts a change from today or later', () => {
    expect(rateProblem(ok, '2027-01-02')).toBeNull()
    expect(rateProblem({ ...ok, from: '2027-02-01', clientPrice: '' }, '2027-01-02')).toBeNull()
  })
  it('never changes the past', () => {
    expect(rateProblem({ ...ok, from: '2027-01-01' }, '2027-01-02')).toMatch(/минулі уроки зберігають/)
  })
  it('needs a sum and a currency', () => {
    expect(rateProblem({ ...ok, teacherRate: '', clientPrice: '' }, '2027-01-02')).toMatch(/або обидві/)
    expect(rateProblem({ ...ok, teacherRate: 'x' }, '2027-01-02')).toMatch(/Ставка/)
    expect(rateProblem({ ...ok, currency: 'GBP' }, '2027-01-02')).toMatch(/валюту/)
    expect(rateProblem({ ...ok, from: '2027-13-40' }, '2027-01-02')).toMatch(/дату/)
  })
})

describe('display', () => {
  it('sorts newest first and formats money', () => {
    expect(newestFirst(rows)[0].from).toBe('2027-02-01')
    expect(money(350, 'UAH')).toBe('350 ₴')
    expect(money(12.5, 'EUR')).toBe('12.50 €')
    expect(money(null, 'USD')).toBe('—')
  })
})
