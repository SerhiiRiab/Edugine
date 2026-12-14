import { describe, expect, it } from 'vitest'
import { learningOrder, levelBand, ringOf, starLayout, territoryOf } from './star-layout'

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
    expect(['A2', 'B1', 'B1+', 'B2', 'C1'].map(levelBand)).toEqual(['A2', 'B1', 'B1', 'B2', null])
  })
})
