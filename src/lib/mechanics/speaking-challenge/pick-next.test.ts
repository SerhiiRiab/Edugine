import { describe, expect, it } from 'vitest'
import { pickNextWord, type SpeakingChallengeState } from './types'

const words = ['a', 'b', 'c', 'd', 'e']
const base: SpeakingChallengeState = {
  words, shuffleQueue: [], currentWord: '', wordHistory: [], turnOrder: ['s1', 's2'],
  currentSpeakerIndex: 0, turnStartedAt: null, turnDuration: 60, wordChangedAt: null,
  wordInterval: 15, status: 'active', instructions: '',
}

describe('pickNextWord', () => {
  it('a student gets every card once before any comes again', () => {
    let s = { ...base }
    const got: string[] = []
    for (let i = 0; i < words.length; i++) {
      const r = pickNextWord(s, 's1')
      got.push(r.word)
      s = { ...s, currentWord: r.word, shuffleQueue: r.shuffleQueue, seenBy: r.seenBy }
    }
    expect([...got].sort()).toEqual(words)
  })

  it('on the second round a student gets cards they have not had', () => {
    // The queue is empty (round over); s2 had a, b, c, s1 had d, e.
    for (let n = 0; n < 50; n++) {
      const r = pickNextWord({ ...base, currentWord: 'e', seenBy: { s1: ['d', 'e'], s2: ['a', 'b', 'c'] } }, 's1')
      expect(['a', 'b', 'c']).toContain(r.word)
      expect(r.seenBy.s1).toEqual(['d', 'e', r.word])
    }
  })

  it('never repeats the card on screen and works without seenBy', () => {
    for (let n = 0; n < 50; n++) {
      const r = pickNextWord({ ...base, currentWord: 'a', shuffleQueue: [0, 3] })
      expect(r.word).toBe('d')
    }
  })

  it('a student who had every card still gets one', () => {
    const r = pickNextWord({ ...base, currentWord: 'a', seenBy: { s1: words } }, 's1')
    expect(words).toContain(r.word)
    expect(r.word).not.toBe('a')
  })
})
