import { describe, expect, it } from 'vitest'
import { hardestGaps, isWordBankFillCorrect, wordBankExtras, wordBankGapStats } from './host-view'

describe('word bank host view', () => {
  it('grades like the player', () => {
    expect(isWordBankFillCorrect(' Went ', 'went')).toBe(true)
    expect(isWordBankFillCorrect(null, 'went')).toBe(false)
    expect(isWordBankFillCorrect('go', 'went')).toBe(false)
  })

  it('counts each gap among students who submitted only', () => {
    const stats = wordBankGapStats(['a', 'b'], [
      { wbResults: [true, false] },
      { wbResults: [true, true] },
      {},
    ])
    expect(stats).toEqual([
      { gap: 0, answer: 'a', correct: 2, of: 2 },
      { gap: 1, answer: 'b', correct: 1, of: 2 },
    ])
  })

  it('lists gaps under 60 %, most missed first', () => {
    const stats = wordBankGapStats(['a', 'b', 'c'], [
      { wbResults: [false, true, false] },
      { wbResults: [false, true, true] },
    ])
    expect(hardestGaps(stats).map(s => s.gap)).toEqual([0, 2])
    expect(hardestGaps(wordBankGapStats(['a'], []))).toEqual([])
  })

  it('finds the extra words', () => {
    expect(wordBankExtras(['went', 'Go', 'go', 'saw', 'Went'], ['went', 'saw'])).toEqual(['Go'])
  })
})
