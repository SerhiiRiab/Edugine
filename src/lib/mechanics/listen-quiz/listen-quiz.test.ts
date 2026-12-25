import { describe, expect, it } from 'vitest'
import { clipItemIndexes, clipStarts, isListenQuizItem, parseListenQuizLine } from './core'

describe('Listening Quiz lines', () => {
  it('reads a question with the right option marked', () => {
    expect(parseListenQuizLine('What will the shop give? | a refund | *store credit | a discount')).toEqual({
      question: 'What will the shop give?', options: ['a refund', 'store credit', 'a discount'], correctIndex: 1,
    })
  })
  it('reads the script that starts a clip', () => {
    expect(parseListenQuizLine('script: A: Have you got the receipt? / B: No, sorry. | What is missing? | *the receipt | the bag')).toEqual({
      question: 'What is missing?', options: ['the receipt', 'the bag'], correctIndex: 0,
      script: 'A: Have you got the receipt?\nB: No, sorry.',
    })
  })
  it('refuses no mark, two marks, one option', () => {
    expect(parseListenQuizLine('Q? | a | b')).toBeNull()
    expect(parseListenQuizLine('Q? | *a | *b')).toBeNull()
    expect(parseListenQuizLine('Q? | *a')).toBeNull()
    expect(parseListenQuizLine('script: | Q? | *a | b')).toBeNull()
  })
  it('validates items', () => {
    expect(isListenQuizItem({ question: 'Q?', options: ['a', 'b'], correctIndex: 1 })).toBe(true)
    expect(isListenQuizItem({ question: 'Q?', options: ['a', 'b'], correctIndex: 2 })).toBe(false)
    expect(isListenQuizItem({ question: 'Q?', options: ['a', 'b'], correctIndex: 0, audio_url: 'https://evil.example/a.mp3' })).toBe(false)
  })
})

describe('clips', () => {
  const items = [{ script: 'A' }, {}, {}, { script: 'B' }, {}]
  it('every question knows the start of its clip', () => {
    expect(clipStarts(items)).toEqual([0, 0, 0, 3, 3])
    expect(clipItemIndexes(items, 4)).toEqual([3, 4])
    expect(clipItemIndexes(items, 1)).toEqual([0, 1, 2])
  })
})
