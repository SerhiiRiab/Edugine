import { describe, expect, it } from 'vitest'
import type { MapState } from './engine'
import { topicFromSkills, tutorChanges } from './lesson'

describe('topicFromSkills', () => {
  it('every skill known → topic known', () => {
    expect(topicFromSkills('border', ['knows', 'knows'])).toBe('knows')
  })
  it('a known topic keeps its unchecked skills known: one «knows» mark changes nothing', () => {
    expect(topicFromSkills('knows', ['knows', undefined, undefined])).toBe('knows')
  })
  it('one skill growing in a known topic → the topic grows', () => {
    expect(topicFromSkills('knows', ['border', undefined, undefined])).toBe('border')
  })
  it('a fading skill → fading topic', () => {
    expect(topicFromSkills('knows', ['knows', 'fading'])).toBe('fading')
  })
  it('known + recognised → passive', () => {
    expect(topicFromSkills('knows', ['knows', 'passive', undefined])).toBe('passive')
  })
  it('an unchecked topic with one skill known → growing (the rest not checked yet)', () => {
    expect(topicFromSkills('fog', ['knows', undefined, undefined])).toBe('border')
  })
  it('an unchecked topic stays unchecked until a skill is marked', () => {
    expect(topicFromSkills('fog', [undefined, 'fog'])).toBe('fog')
    expect(topicFromSkills('border', [])).toBe('border')
  })
})

describe('tutorChanges', () => {
  const map = {
    nodesOf: new Map([['G3', ['G3.1', 'G3.2', 'G3.3']], ['F2', ['F2.1', 'F2.2']]]),
    clusterOf: new Map([['G3.1', 'G3'], ['G3.2', 'G3'], ['G3.3', 'G3'], ['F2.1', 'F2'], ['F2.2', 'F2']]),
  }
  const nodes = new Map<string, MapState>([['G3.1', 'knows']])
  const clusters = new Map<string, MapState>([['G3', 'knows']])

  it('records the marked skills that change and the topic they move', () => {
    expect(tutorChanges({ 'G3.2': 'border' }, map, nodes, clusters)).toEqual([
      { scope: 'node', code: 'G3.2', state: 'border', prev: 'fog' },
      { scope: 'cluster', code: 'G3', state: 'border', prev: 'knows' },
    ])
  })
  it('a mark equal to the stored state changes nothing', () => {
    expect(tutorChanges({ 'G3.1': 'knows' }, map, nodes, clusters)).toEqual([])
  })
  it('speaking skills work the same way', () => {
    expect(tutorChanges({ 'F2.1': 'knows', 'F2.2': 'knows' }, map, new Map(), new Map())).toEqual([
      { scope: 'node', code: 'F2.1', state: 'knows', prev: 'fog' },
      { scope: 'node', code: 'F2.2', state: 'knows', prev: 'fog' },
      { scope: 'cluster', code: 'F2', state: 'knows', prev: 'fog' },
    ])
  })
  it('ignores unknown codes, «fog» and empty marks', () => {
    expect(tutorChanges({ X1: 'knows', 'G3.2': 'fog', 'G3.3': undefined }, map, nodes, clusters)).toEqual([])
  })
})
