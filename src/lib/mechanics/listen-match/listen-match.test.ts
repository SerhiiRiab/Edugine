import { describe, expect, it } from 'vitest'
import { matchPool, MATCH_MIN_OPTIONS, isListenMatchItem, matchTarget, parseListenMatchLine } from './core'

describe('Listen & Match', () => {
  it('reads lines with and without a match', () => {
    expect(parseListenMatchLine('fifteen')).toEqual({ text: 'fifteen' })
    expect(parseListenMatchLine("It's quarter past three. | 3:15")).toEqual({ text: "It's quarter past three.", match: '3:15' })
    expect(parseListenMatchLine(' | 3:15')).toBeNull()
  })
  it('shows the match, else the text', () => {
    expect(matchTarget({ text: 'fifteen' })).toBe('fifteen')
    expect(matchTarget({ text: "It's quarter past three.", match: '3:15' })).toBe('3:15')
  })
  it('validates items', () => {
    expect(isListenMatchItem({ text: 'fifty' })).toBe(true)
    expect(isListenMatchItem({ text: '' })).toBe(false)
    expect(isListenMatchItem({ text: 'x', audio_url: 'https://evil.example/a.mp3' })).toBe(false)
  })
})

describe('matchPool', () => {
  it('offers the recordings still to come, the current one included', () => {
    expect(matchPool(6, 0, 's')).toEqual([0, 1, 2, 3, 4, 5])
    expect(matchPool(6, 2, 's')).toEqual([2, 3, 4, 5])
  })
  it('never comes down to fewer than three options', () => {
    for (let cur = 0; cur < 6; cur++) {
      const pool = matchPool(6, cur, `p:${cur}`)
      expect(pool.length).toBeGreaterThanOrEqual(MATCH_MIN_OPTIONS)
      expect(pool).toContain(cur)
      expect(new Set(pool).size).toBe(pool.length)
    }
  })
  it('the last recording gets two earlier ones, the same for the same seed', () => {
    const a = matchPool(6, 5, 'x')
    expect(a).toHaveLength(3)
    expect(a).toContain(5)
    expect(matchPool(6, 5, 'x')).toEqual(a)
  })
  it('with two items both are offered every time', () => {
    expect(matchPool(2, 1, 'y')).toEqual([0, 1])
  })
})
