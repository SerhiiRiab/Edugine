import { describe, expect, it } from 'vitest'
import { ukCount, UK } from './plural-uk'

describe('ukCount', () => {
  it('picks the Ukrainian form', () => {
    expect(ukCount(1, UK.student)).toBe('1 студент')
    expect(ukCount(3, UK.student)).toBe('3 студенти')
    expect(ukCount(5, UK.student)).toBe('5 студентів')
    expect(ukCount(11, UK.group)).toBe('11 груп')
    expect(ukCount(21, UK.group)).toBe('21 група')
    expect(ukCount(0, UK.lesson)).toBe('0 уроків')
  })
})
