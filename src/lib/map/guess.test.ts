import { describe, expect, it } from 'vitest'
import { guessFromLevel, guessFromTopic } from './guess'

const nodes = [
  { code: 'G1.1', level: 'A2', state: 'fog' as const },
  { code: 'G1.2', level: 'A2', state: 'knows' as const },
  { code: 'G1.3', level: 'B1', state: 'knows' as const },
  { code: 'G1.4', level: 'B1', state: 'fog' as const },
  { code: 'G1.5', level: 'B1', state: 'border' as const },
  { code: 'G1.6', level: 'B1+', state: 'fog' as const },
]

describe('guess from topic', () => {
  it('fills unchecked skills up to the highest known level of a known topic', () => {
    expect([...guessFromTopic('knows', nodes)].sort()).toEqual(['G1.1', 'G1.4'])
  })
  it('never touches checked skills or harder ones', () => {
    const g = guessFromTopic('knows', nodes)
    expect(g.has('G1.5')).toBe(false)
    expect(g.has('G1.6')).toBe(false)
  })
  it('guesses nothing in a topic that is not known, or with no known skill', () => {
    expect(guessFromTopic('passive', nodes).size).toBe(0)
    expect(guessFromTopic('knows', nodes.map(n => ({ ...n, state: 'fog' as const }))).size).toBe(0)
  })
})

describe('guess from level (untested topics)', () => {
  const b1 = (state: 'knows' | 'border', i: number) => ({ code: `G1.${i}`, level: i % 2 ? 'B1' : 'B2', state })
  const tested = (states: Array<'knows' | 'border'>) => ({ code: 'G1', checkMethod: 'test' as const, state: 'knows' as const, nodes: states.map((s, i) => b1(s, i)) })
  const g15 = { code: 'G15', checkMethod: 'test' as const, state: 'fog' as const, nodes: [
    { code: 'G15.1', level: 'A2', state: 'fog' as const }, { code: 'G15.2', level: 'A2', state: 'fog' as const },
  ] }
  const f6 = { code: 'F6', checkMethod: 'speaking' as const, state: 'fog' as const, nodes: [{ code: 'F6.1', level: 'A2', state: 'fog' as const }] }
  const c1 = { code: 'G17', checkMethod: 'test' as const, state: 'fog' as const, nodes: [{ code: 'G17.1', level: 'C1', state: 'fog' as const }] }

  it('a strong student: the A2 topics the test never asks read «Схоже, знаєте»; harder or speaking ones don\'t', () => {
    const g = guessFromLevel([tested(Array(8).fill('knows')), g15, f6, c1])
    expect([...g].sort()).toEqual(['G15.1', 'G15.2'])
  })
  it('a weak student (most higher skills wrong) or too few checks: nothing', () => {
    expect(guessFromLevel([tested(['knows', 'border', 'border', 'border', 'knows', 'border', 'border', 'border']), g15]).size).toBe(0)
    expect(guessFromLevel([tested(['knows', 'knows', 'knows']), g15]).size).toBe(0)
  })
  it('a topic with any checked skill is left to guessFromTopic', () => {
    const partly = { ...g15, nodes: [g15.nodes[0], { ...g15.nodes[1], state: 'border' as const }] }
    expect(guessFromLevel([tested(Array(8).fill('knows')), partly]).size).toBe(0)
  })
})
