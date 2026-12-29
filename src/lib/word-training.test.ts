import { describe, expect, it } from 'vitest'
import { checkTyped, chooseOptions, exerciseFor, MAX_STEP, nextReview, REVIEW_DAYS, type TrainWord } from './word-training'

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
  it('goes from choosing to listening to recall', () => {
    expect(exerciseFor(0, { canListen: true, optionCount: 8 })).toBe('choose')
    expect(exerciseFor(2, { canListen: true, optionCount: 8 })).toBe('listen')
    expect(exerciseFor(4, { canListen: true, optionCount: 8 })).toBe('recall')
  })
  it('falls back when there are few words or no voice', () => {
    expect(exerciseFor(0, { canListen: true, optionCount: 2 })).toBe('listen')
    expect(exerciseFor(0, { canListen: false, optionCount: 2 })).toBe('recall')
    expect(exerciseFor(2, { canListen: false, optionCount: 8 })).toBe('recall')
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
