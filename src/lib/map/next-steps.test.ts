import { describe, expect, it } from 'vitest'
import type { MapState } from './engine'
import { CLUSTER_SKILLS, nextSteps, type ClusterStateRow } from './next-steps'
import { loadMap } from './test-seed'

const map = loadMap()
const states = (s: Record<string, MapState>): Record<string, ClusterStateRow> =>
  Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { state: v }]))
const steps = (s: Record<string, MapState>, goals: Parameters<typeof nextSteps>[3] = []) =>
  nextSteps(map.clusters, map.clusterEdges, states(s), goals)

describe('next steps', () => {
  it('every cluster has a skill wording', () => {
    for (const c of map.clusters) expect(CLUSTER_SKILLS[c.code], c.code).toBeTruthy()
  })

  it('only border clusters whose firm prerequisites are all known', () => {
    // G4 needs G3 (firm), G5 needs G2 (firm). G3 unknown → G4 is out.
    const r = steps({ G2: 'knows', G3: 'border', G4: 'border', G5: 'border', G12: 'border' })
    const codes = r.map(s => s.code)
    expect(codes).not.toContain('G4')
    expect(codes).toEqual(expect.arrayContaining(['G3', 'G5', 'G12']))
    expect(r.every(s => s.kind === 'border')).toBe(true)
  })

  it('goal first, then soft prerequisites known, then most dependents', () => {
    // G3: G9/G10/F1/G4/G5… depend on it; G14 matters for «travel».
    const s = { G1: 'knows', G2: 'knows', G3: 'border', G12: 'border', L1: 'border', G14: 'border' } as const
    expect(steps(s, ['travel'])[0]).toMatchObject({ code: 'G14', forGoal: true })
    // No goal: G3 (soft prereq G2 known, many dependents) comes first.
    expect(steps(s)[0].code).toBe('G3')
  })

  it('fills up with passive clusters when the border is short', () => {
    const r = steps({ G1: 'knows', G2: 'border', G14: 'passive', L2: 'passive', G12: 'fog' })
    expect(r.map(s => [s.code, s.kind])).toEqual([['G2', 'border'], ['G14', 'passive'], ['L2', 'passive']])
  })

  it('at most three, none when nothing qualifies', () => {
    expect(steps({ G1: 'border', G2: 'border', G3: 'border', G6: 'border', G12: 'border' })).toHaveLength(3)
    expect(steps({ G1: 'knows', G2: 'fog' })).toEqual([])
  })
})
