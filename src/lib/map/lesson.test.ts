import { describe, expect, it } from 'vitest'
import { speakingBase, suggestLessonChanges } from './lesson'
import { loadMap } from './test-seed'

const edges = loadMap().clusterEdges

describe('lesson: speaking outweighs the test', () => {
  it('speaking skills are built on the clusters from the spec', () => {
    expect(speakingBase(edges, 'F1').sort()).toEqual(['G2', 'G3'])
    expect(speakingBase(edges, 'F3')).toEqual(['G14'])
    expect(speakingBase(edges, 'F4')).toEqual(['G10'])
    expect(speakingBase(edges, 'F5').sort()).toEqual(['G7', 'G8'])
    expect(speakingBase(edges, 'F2')).toEqual([])
  })

  it('test «knows» + speaking ⚠️/❌ → passive', () => {
    const r = suggestLessonChanges(edges, { G2: 'knows', G3: 'knows' }, { F1: 'border' })
    expect(r).toEqual([
      { code: 'G2', from: 'knows', to: 'passive', because: 'F1' },
      { code: 'G3', from: 'knows', to: 'passive', because: 'F1' },
    ])
    expect(suggestLessonChanges(edges, { G10: 'knows' }, { F4: 'fog' })).toEqual([
      { code: 'G10', from: 'knows', to: 'passive', because: 'F4' },
    ])
  })

  it('test «passive» / «border» + speaking ✅ → knows', () => {
    expect(suggestLessonChanges(edges, { G14: 'passive' }, { F3: 'knows' })).toEqual([
      { code: 'G14', from: 'passive', to: 'knows', because: 'F3' },
    ])
    expect(suggestLessonChanges(edges, { G7: 'border', G8: 'fog' }, { F5: 'knows' })).toEqual([
      { code: 'G7', from: 'border', to: 'knows', because: 'F5' },
    ])
  })

  it('no change where the test and speaking agree, or nothing applies', () => {
    expect(suggestLessonChanges(edges, { G14: 'knows' }, { F3: 'knows' })).toEqual([])
    expect(suggestLessonChanges(edges, { G14: 'border' }, { F3: 'border' })).toEqual([])
    expect(suggestLessonChanges(edges, { G2: 'fog' }, { F1: 'knows' })).toEqual([]) // fog: the test has no evidence
    expect(suggestLessonChanges(edges, {}, { F2: 'fog' })).toEqual([])
  })

  it('a wrong speaking skill blocks a lift from another one on the same cluster', () => {
    expect(suggestLessonChanges(edges, { G3: 'border' }, { F1: 'knows' })).toEqual([
      { code: 'G3', from: 'border', to: 'knows', because: 'F1' },
    ])
    // Add an edge so G3 is the base of two speaking skills.
    const shared = [...edges, { from_code: 'G3', to_code: 'F2', kind: 'soft' as const }]
    expect(suggestLessonChanges(shared, { G3: 'border' }, { F1: 'knows', F2: 'fog' })).toEqual([])
  })
})
