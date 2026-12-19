import { describe, expect, it } from 'vitest'
import { computeCoverage, type CoverageNode } from './coverage'

const nodes: CoverageNode[] = [
  { code: 'G12.1', cluster_code: 'G12', level: 'B1', can_do: 'who / which' },
  { code: 'G12.4', cluster_code: 'G12', level: 'B2', can_do: 'non-defining' },
  { code: 'L3.1', cluster_code: 'L3', level: 'B1', can_do: 'make' },
  { code: 'G17.1', cluster_code: 'G17', level: 'C1', can_do: 'cleft' },
  { code: 'F6.1', cluster_code: 'F6', level: 'A2', can_do: 'keep going' },
]

describe('computeCoverage', () => {
  it('counts a node covered by its own code or its cluster code', () => {
    const c = computeCoverage(nodes, [
      { id: 'a', title: 'Relatives', level: 'B1', map_codes: ['G12.1'] },
      { id: 'b', title: 'Collocations', level: 'B1', map_codes: ['L3'] },
    ])
    expect(c.total).toBe(5)
    expect(c.covered).toBe(2)
    expect(c.missing.map(n => n.code)).toEqual(['G12.4', 'G17.1', 'F6.1'])
    expect(c.nodes.find(n => n.code === 'L3.1')!.lessons).toEqual([{ id: 'b', title: 'Collocations', via: 'cluster' }])
  })

  it('orders levels A2 → C1 and counts per level', () => {
    const c = computeCoverage(nodes, [{ id: 'a', title: 'X', level: 'B1', map_codes: ['G12', 'F6.1'] }])
    expect(c.levels).toEqual([
      { level: 'A2', total: 1, covered: 1 },
      { level: 'B1', total: 2, covered: 1 },
      { level: 'B2', total: 1, covered: 1 },
      { level: 'C1', total: 1, covered: 0 },
    ])
  })

  it('lists lessons without codes, sorted, and ignores repeated codes', () => {
    const c = computeCoverage(nodes, [
      { id: 'z', title: 'Zebra', level: null, map_codes: [] },
      { id: 'y', title: 'Apple', level: 'A2', map_codes: null },
      { id: 'x', title: 'Twice', level: 'B1', map_codes: ['G12.1', 'G12.1'] },
    ])
    expect(c.lessonsWithoutCodes.map(l => l.title)).toEqual(['Apple', 'Zebra'])
    expect(c.nodes.find(n => n.code === 'G12.1')!.lessons).toHaveLength(1)
  })
})
