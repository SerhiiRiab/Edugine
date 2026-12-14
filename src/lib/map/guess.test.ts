import { describe, expect, it } from 'vitest'
import { guessFromTopic } from './guess'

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
