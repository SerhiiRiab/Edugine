import { describe, expect, it } from 'vitest'
import { cleanMapCode, normalizeMapCodes, MAX_MAP_CODES } from './lesson-codes'

const known = ['G1', 'G1.1', 'G1.2', 'G11', 'G11.3']

describe('lesson map codes', () => {
  it('cleans the old karta: tag form', () => {
    expect(cleanMapCode(' karta:g11.3 ')).toBe('G11.3')
    expect(cleanMapCode('g1')).toBe('G1')
  })

  it('keeps known codes in map order, de-duplicated, and reports unknown ones', () => {
    expect(normalizeMapCodes(['g11.3', 'G1', 'karta:G11.3', 'X9', 'x9', ''], known)).toEqual({
      codes: ['G1', 'G11.3'],
      unknown: ['X9'],
    })
  })

  it('caps the list', () => {
    const many = Array.from({ length: 20 }, (_, i) => `N${i}`)
    expect(normalizeMapCodes(many, many).codes).toHaveLength(MAX_MAP_CODES)
  })
})
