import { describe, expect, it } from 'vitest'
import { learningOrder, starLayout, territoryOf } from './star-layout'

describe('star map layout', () => {
  it('puts prerequisites first inside a constellation', () => {
    const order = learningOrder([{ code: 'G1.3' }, { code: 'G1.1' }, { code: 'G1.2' }], [
      { from_code: 'G1.1', to_code: 'G1.3', kind: 'firm' },
      { from_code: 'G1.2', to_code: 'G1.3', kind: 'firm' },
      { from_code: 'X9.9', to_code: 'G1.2', kind: 'soft' }, // other cluster: ignored
    ])
    expect(order).toEqual(['G1.1', 'G1.2', 'G1.3'])
  })

  it('rings by state: known core, in progress, fog outside', () => {
    expect(['knows', 'passive', 'border', 'fading', 'fog'].map(s => territoryOf(s as never))).toEqual(['k', 'd', 'd', 'd', 'x'])
    const L = starLayout([
      { code: 'A', state: 'knows', nodes: [{ code: 'A.1' }] },
      { code: 'B', state: 'border', nodes: [{ code: 'B.1' }, { code: 'B.2' }] },
      { code: 'C', state: 'fog', nodes: [] },
    ], [])
    const r = (code: string) => { const c = L.clusters.find(c => c.code === code)!; return Math.hypot(c.x - 500, c.y - 500) }
    expect(r('A')).toBeLessThan(r('B'))
    expect(r('B')).toBeLessThan(r('C'))
    expect(L.front.startsWith('M')).toBe(true)
    expect(L.outer.startsWith('M')).toBe(true)
  })

  it('no known core → no front line', () => {
    expect(starLayout([{ code: 'A', state: 'fog', nodes: [] }], []).front).toBe('')
  })
})
