import { describe, expect, it } from 'vitest'
import { parseOddOneOutLine, validateOddOneOutItem } from './core'
import { parseWordFormationLine } from '@/lib/mechanics/word-formation/core'
import { answersUseKeyword, parseRephraseLine } from '@/lib/mechanics/rephrase/core'
import { toSelfTestActivity } from '@/lib/self-test/safe-items'
import { gradeItemAnswer } from '@/lib/self-test/grading'

describe('odd_one_out', () => {
  it('parses the odd word and why', () => {
    expect(parseOddOneOutLine("apple | banana | *carrot | cherry | why: it's a vegetable")).toEqual({
      options: ['apple', 'banana', 'carrot', 'cherry'], correctIndex: 2, explanation: "it's a vegetable",
    })
    expect(parseOddOneOutLine('apple | banana | carrot')).toBeNull()
    expect(parseOddOneOutLine('apple | *banana')).toBeNull()
    expect(validateOddOneOutItem({ options: ['a', 'A', 'b'], correctIndex: 0 })).toBe(false)
  })
})

describe('word_formation', () => {
  it('parses sentence | BASE | answer', () => {
    expect(parseWordFormationLine('She was very ___ in her job. | success | successful')).toEqual({
      sentence: 'She was very ___ in her job.', base: 'SUCCESS', answer: 'successful',
    })
    expect(parseWordFormationLine('No gap here. | SUCCESS | successful')).toBeNull()
  })
})

describe('rephrase', () => {
  it('parses and requires the key word in every answer', () => {
    expect(parseRephraseLine("I haven't seen him for years. | last | The ___ him was years ago. | last time I saw")).toEqual({
      original: "I haven't seen him for years.", keyword: 'LAST', sentence: 'The ___ him was years ago.', answer: 'last time I saw',
    })
    expect(answersUseKeyword('time I saw/last time I saw', 'last')).toBe(false)
    expect(parseRephraseLine('A. | TWO WORDS | B ___. | two words')).toBeNull()
  })
})

describe('tests and homework', () => {
  it('never send the answer; graded on the server', () => {
    const odd = toSelfTestActivity('odd_one_out', [{ id: 'a', data: { options: ['apple', 'carrot', 'pear'], correctIndex: 1, explanation: 'vegetable' } }] as never, () => 'x')
    const wf = toSelfTestActivity('word_formation', [{ id: 'b', data: { sentence: 'Very ___.', base: 'SUCCESS', answer: 'successful' } }] as never, () => 'x')
    const rp = toSelfTestActivity('rephrase', [{ id: 'c', data: { original: 'A.', keyword: 'LAST', sentence: 'The ___ him.', answer: 'last time I saw' } }] as never, () => 'x')
    const json = JSON.stringify([odd, wf, rp])
    for (const secret of ['correctIndex', 'vegetable', 'successful', 'time I saw']) expect(json).not.toContain(secret)
    expect(json).toContain('SUCCESS')
    expect(json).toContain('LAST')
    expect(gradeItemAnswer({ mechanic: 'odd_one_out', choice: 1 }, { options: ['apple', 'carrot', 'pear'], correctIndex: 1 })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'word_formation', text: 'Successful' }, { answer: 'successful' })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'word_formation', text: 'successfull' }, { answer: 'successful' })).toBe(false)
    expect(gradeItemAnswer({ mechanic: 'rephrase', text: 'last time I saw' }, { answer: "last time I saw/last time I've seen" })).toBe(true)
    expect(gradeItemAnswer({ mechanic: 'rephrase', text: '' }, { answer: 'x' })).toBe(null)
  })
})
