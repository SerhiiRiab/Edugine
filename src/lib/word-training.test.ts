import { describe, expect, it } from 'vitest'
import { bareWord, checkTyped, chooseOptions, daysUntil, exerciseFor, gapSentence, letterTiles, listProgress, matchGroup, MAX_STEP, nextReview, nextReviewDay, REVIEW_DAYS, STEP_KINDS, tilesMakeWord, wordOptions, type TrainWord } from './word-training'

const now = new Date('2026-12-29T10:00:00Z')
const days = (d: Date) => Math.round((d.getTime() - now.getTime()) / 86400000)

describe('nextReview', () => {
  it('walks 1, 3, 7, 14, 30 days, then known', () => {
    let step = 0
    for (const d of REVIEW_DAYS) {
      const r = nextReview(step, true, now)
      expect(days(r.dueAt)).toBe(d)
      expect(r.known).toBe(false)
      step = r.step
    }
    expect(step).toBe(MAX_STEP)
    expect(nextReview(step, true, now).known).toBe(true)
  })
  it('a wrong answer starts again tomorrow', () => {
    const r = nextReview(4, false, now)
    expect(r).toMatchObject({ step: 0, known: false })
    expect(days(r.dueAt)).toBe(1)
  })
  it('clamps a bad step', () => {
    expect(nextReview(-3, true, now).step).toBe(1)
    expect(nextReview(99, true, now).known).toBe(true)
  })
})

describe('exerciseFor', () => {
  const all = { canListen: true, optionCount: 4, wordCount: 4, hasGap: true }
  it('picks one of the kinds for the step', () => {
    for (let step = 0; step <= MAX_STEP; step++) {
      for (const r of [0, 0.4, 0.99]) expect(STEP_KINDS[step]).toContain(exerciseFor(step, all, () => r))
    }
  })
  it('varies within a step', () => {
    expect(exerciseFor(1, all, () => 0)).toBe('reverse')
    expect(exerciseFor(1, all, () => 0.9)).toBe('choose')
  })
  it('falls back when an exercise cannot be built', () => {
    expect(exerciseFor(0, { canListen: true, optionCount: 2 })).not.toBe('choose')
    expect(exerciseFor(3, { canListen: false, optionCount: 4, wordCount: 2, hasGap: true }, () => 0)).toBe('letters')
    expect(exerciseFor(4, { canListen: false, optionCount: 0 })).toBe('recall')
    expect(exerciseFor(0, { canListen: false, optionCount: 0 })).toBe('letters')
  })
})

describe('matchGroup / wordOptions', () => {
  const w = (id: string, word: string, uk: string, step = 0): TrainWord => ({ id, word, meaning: word, translations: { uk }, step })
  const words = [w('1', 'proud', 'гордий'), w('2', 'jealous', 'заздрісний'), w('3', 'grateful', 'вдячний', 2), w('4', 'ashamed', 'присоромлений'), w('5', 'worried', 'стурбований')]
  it('pairs 3–5 new words with different meanings', () => {
    expect(matchGroup(words).map(x => x.id)).toEqual(['1', '2', '4', '5'])
    expect(matchGroup(words.slice(0, 3))).toEqual([])
  })
  it('gives 4 different words', () => {
    const o = wordOptions(words[0], words, () => 0.5)
    expect(o).toHaveLength(4)
    expect(o).toContain('proud')
    expect(wordOptions(words[0], words.slice(0, 2))).toEqual([])
  })
})

describe('gapSentence / tiles', () => {
  it('finds the word or its form', () => {
    expect(gapSentence('She works from home.', 'work')).toBe('She _____ from home.')
    expect(gapSentence('Can I borrow your pen?', 'to borrow')).toBe('Can I _____ your pen?')
    expect(gapSentence('I couldn\'t live without my morning coffee.', "I couldn't live without...")).toBe('_____ my morning coffee.')
    expect(gapSentence('Network often.', 'work')).toBe('')
    expect(gapSentence('', 'work')).toBe('')
  })
  it('keeps the «…» of a phrase out of the answer', () => {
    expect(bareWord('Most days I...')).toBe('Most days I')
    expect(bareWord('hardly ever')).toBe('hardly ever')
  })
  it('letters for a word, words for a phrase, never in order', () => {
    const t = letterTiles('budget', () => 0)
    expect([...t].sort().join('')).toBe('bdegtu')
    expect(t.join('')).not.toBe('budget')
    expect(tilesMakeWord(['b', 'u', 'd', 'g', 'e', 't'], 'budget')).toBe(true)
    const p = letterTiles('Most days I...', () => 0)
    expect([...p].sort()).toEqual(['I', 'Most', 'days'])
    expect(tilesMakeWord(['Most', 'days', 'I'], 'Most days I...')).toBe(true)
    expect(tilesMakeWord(['b', 'o', 'r', 'r', 'o', 'w'], 'to borrow')).toBe(true)
  })
})

describe('progress', () => {
  it('counts stages, a known word is all the way', () => {
    expect(listProgress([])).toBe(0)
    expect(listProgress([{ known: true }, { known: false, step: 0 }])).toBe(50)
    expect(listProgress([{ known: false, step: 3 }])).toBe(50)
  })
  it('finds the next review day in Kyiv time', () => {
    const at = new Date('2026-12-29T21:30:00Z') // 23:30 in Kyiv
    expect(daysUntil(new Date('2026-12-29T22:30:00Z'), at)).toBe(1) // 00:30 next day
    const words = [
      { known: false, dueAt: '2026-12-29T08:00:00Z' }, // today: not counted
      { known: false, dueAt: '2026-12-31T10:00:00Z' },
      { known: false, dueAt: '2026-12-31T18:00:00Z' },
      { known: false, dueAt: '2027-01-05T10:00:00Z' },
      { known: true, dueAt: '2026-12-30T10:00:00Z' },
    ]
    expect(nextReviewDay(words, new Date('2026-12-29T10:00:00Z'))).toEqual({ days: 2, count: 2 })
    expect(nextReviewDay([{ known: false, dueAt: null }], at)).toBeNull()
  })
})

describe('checkTyped', () => {
  it('ignores case, punctuation, articles and "to"', () => {
    expect(checkTyped('  Fed up!', 'fed up')).toBe('right')
    expect(checkTyped('borrow', 'to borrow')).toBe('right')
    expect(checkTyped("don't", 'don’t')).toBe('right')
  })
  it('lets one letter slip in longer words', () => {
    expect(checkTyped('jelous', 'jealous')).toBe('typo')
    expect(checkTyped('cat', 'car')).toBe('wrong')
    expect(checkTyped('', 'car')).toBe('wrong')
    expect(checkTyped('grateful', 'proud')).toBe('wrong')
  })
})

describe('chooseOptions', () => {
  const w = (id: string, word: string, uk: string): TrainWord => ({ id, word, meaning: word, translations: { uk }, step: 0 })
  const pool = [w('1', 'proud', 'гордий'), w('2', 'jealous', 'заздрісний'), w('3', 'grateful', 'вдячний'), w('4', 'ashamed', 'присоромлений'), w('5', 'worried', 'стурбований')]
  it('gives 4 different meanings with the right one', () => {
    const o = chooseOptions(pool[0], pool, () => 0.3)
    expect(o).toHaveLength(4)
    expect(o).toContain('гордий')
    expect(new Set(o).size).toBe(4)
  })
  it('gives nothing with fewer than 4 words', () => {
    expect(chooseOptions(pool[0], pool.slice(0, 3))).toEqual([])
  })
})
