import { describe, expect, it } from 'vitest'
import { lengthBiasWarning, longestRightShare, optionQuestions, rightIsLongest } from './answer-length'

const mc = (options: string[], correctIndex: number) => ({ question: 'Q?', options, correctIndex })

describe('answer length', () => {
  it('finds the right option as the only longest one', () => {
    expect(rightIsLongest({ options: ['a', 'the long right one', 'bb'], right: [1] })).toBe(true)
    expect(rightIsLongest({ options: ['same', 'same'], right: [0] })).toBe(false)
    expect(rightIsLongest({ options: ['short', 'a much longer wrong one'], right: [0] })).toBe(false)
  })
  it('reads each mechanic', () => {
    expect(optionQuestions('word_choice', { sentence: 'x', blanks: [{ options: ['a', 'b'], correctIndex: 1 }, { options: ['c', 'd'] }] }))
      .toEqual([{ options: ['a', 'b'], right: [1] }, { options: ['c', 'd'], right: [0] }])
    expect(optionQuestions('dialogue_path', { speaker: 'A', line: 'l', choices: [{ text: 'x', quality: 'poor' }, { text: 'yy', quality: 'best' }] }))
      .toEqual([{ options: ['x', 'yy'], right: [1] }])
    expect(optionQuestions('dialogue_path', { ending: 'good', title: 't', line: 'l' })).toEqual([])
    expect(optionQuestions('true_false', { statement: 's', isTrue: true })).toEqual([])
  })
  it('warns only when most questions give it away', () => {
    const biased = [mc(['no', 'yes, of course I can', 'maybe'], 1), mc(['a', 'the right one here', 'b'], 1), mc(['x', 'y', 'the longest right'], 2)]
    expect(longestRightShare('multiple_choice', biased)).toEqual({ longest: 3, total: 3 })
    expect(lengthBiasWarning('multiple_choice', biased)).toMatch(/3 of 3 questions/)
    const fair = [...biased, mc(['a long wrong option here', 'ok', 'no'], 1), mc(['short', 'a very long wrong one', 'x'], 0), mc(['yes', 'no', 'not really sure'], 0)]
    expect(lengthBiasWarning('multiple_choice', fair)).toBeNull()
    expect(lengthBiasWarning('multiple_choice', biased.slice(0, 2))).toBeNull()
  })
})
