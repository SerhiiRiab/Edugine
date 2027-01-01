import { describe, expect, it } from 'vitest'
import { homeRadius, learningOrder, levelBand, levelReach, reachPath, ringOf, starLayout, territoryOf } from './star-layout'

describe('star map layout', () => {
  it('puts prerequisites first inside a constellation', () => {
    const order = learningOrder([{ code: 'G1.3' }, { code: 'G1.1' }, { code: 'G1.2' }], [
      { from_code: 'G1.1', to_code: 'G1.3', kind: 'firm' },
      { from_code: 'G1.2', to_code: 'G1.3', kind: 'firm' },
      { from_code: 'X9.9', to_code: 'G1.2', kind: 'soft' }, // other cluster: ignored
    ])
    expect(order).toEqual(['G1.1', 'G1.2', 'G1.3'])
  })

  it('rings by the average level of the skills: basics in the centre', () => {
    expect(ringOf(['A2', 'A2', 'B1'])).toBe(0)
    expect(ringOf(['B1', 'B1', 'B1'])).toBe(1)
    expect(ringOf(['B1', 'B1+', 'B1+'])).toBe(2)
    expect(ringOf(['B1+', 'B2', 'B2'])).toBe(3)
    expect(ringOf(['A1', 'A1', 'A2'])).toBe(0)
    expect(ringOf(['B2', 'C1', 'C1'])).toBe(4)
    expect(ringOf(['C1', 'C2', 'C2'])).toBe(5)
  })

  it('places harder clusters further out, whatever the student knows', () => {
    const L = starLayout([
      { code: 'A', state: 'fog', nodes: [{ code: 'A.1', level: 'A2' }] },
      { code: 'B', state: 'knows', nodes: [{ code: 'B.1', level: 'B1' }, { code: 'B.2', level: 'B1' }] },
      { code: 'C', state: 'knows', nodes: [{ code: 'C.1', level: 'B2' }] },
    ], [])
    const r = (code: string) => { const c = L.clusters.find(c => c.code === code)!; return Math.hypot(c.x - 500, c.y - 500) }
    expect(r('A')).toBeLessThan(r('B'))
    expect(r('B')).toBeLessThan(r('C'))
    expect(L.rings.map(x => x.label)).toEqual(['Основа', 'B1', 'B2'])
    expect(territoryOf('border')).toBe('d')
  })

  it('B1+ belongs to B1 in the level filter', () => {
    expect(['A1', 'A2', 'B1', 'B1+', 'B2', 'C1', 'C2', 'X'].map(levelBand)).toEqual(['A1', 'A2', 'B1', 'B1', 'B2', 'C1', 'C2', null])
  })
  it('sizes the full view from the outermost ring in use', () => {
    const c = (code: string, level: string) => ({ code, state: 'fog' as const, nodes: [{ code: code + '.1', level }] })
    expect(starLayout([c('G1', 'A2'), c('G8', 'B2')], []).outer).toBe(500)
    const wide = starLayout([c('G1', 'A2'), c('G8', 'B2'), c('G20', 'C1'), c('G21', 'C2')], [])
    expect(wide.outer).toBe(740)
    expect(wide.rings.map(r => r.label)).toContain('C2')
  })
})

describe('homeRadius: how far out the map opens', () => {
  it('keeps the student level and the next one in view, never past the outer ring', () => {
    expect(homeRadius('A2', 740)).toBe(380)
    expect(homeRadius('B1', 740)).toBe(500)
    expect(homeRadius('B2', 740)).toBe(620)
    expect(homeRadius('C1', 740)).toBe(740)
    expect(homeRadius(null, 740)).toBe(740)
    expect(homeRadius('B2', 500)).toBe(500)
  })
})

describe('homeRadius on a phone-wide map', () => {
  it('stops at the student level', () => {
    expect(homeRadius('A2', 740, true)).toBe(285)
    expect(homeRadius('B1', 740, true)).toBe(380)
    expect(homeRadius(null, 740, true)).toBe(740)
  })
})

describe('levelReach: the chosen level\'s outline', () => {
  it('keeps the centre inside with no topics', () => {
    expect(levelReach([], 8).every(r => r === 110)).toBe(true)
  })
  it('reaches past a topic in its direction, less elsewhere', () => {
    const r = levelReach([{ x: 800, y: 500 }], 72) // straight right, 300 out
    expect(r[0]).toBeGreaterThanOrEqual(300)
    expect(r[36]).toBeLessThan(150) // the opposite side stays near the centre
  })
  it('gives one closed path with a point per ray', () => {
    const d = reachPath(levelReach([{ x: 500, y: 200 }], 12))
    expect(d.startsWith('M')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
    expect(d.match(/C/g)).toHaveLength(12)
  })
})
