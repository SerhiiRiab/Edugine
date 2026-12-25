import { describe, expect, it } from 'vitest'
import { isListenChooseItem, parseListenChooseLine } from './core'

describe('Listen & Choose lines', () => {
  it('the phrase is the right option among look-alikes', () => {
    expect(parseListenChooseLine("I'd like a coffee. | I like a coffee. | I liked a coffee.")).toEqual({
      text: "I'd like a coffee.", options: ["I'd like a coffee.", 'I like a coffee.', 'I liked a coffee.'], correctIndex: 0,
    })
  })
  it('a marked option: replies or meanings', () => {
    expect(parseListenChooseLine('Could you give me a hand? | No. | *Sure, what do you need?')).toEqual({
      text: 'Could you give me a hand?', options: ['No.', 'Sure, what do you need?'], correctIndex: 1,
    })
  })
  it('refuses lines it cannot read', () => {
    expect(parseListenChooseLine('Just a phrase.')).toBeNull()
    expect(parseListenChooseLine('Phrase | *a | *b')).toBeNull()
    expect(parseListenChooseLine('Phrase | *a')).toBeNull()
  })
  it('validates items', () => {
    expect(isListenChooseItem({ text: 'Hi.', options: ['Hi.', 'High.'], correctIndex: 0 })).toBe(true)
    expect(isListenChooseItem({ text: 'Hi.', options: ['Hi.'], correctIndex: 0 })).toBe(false)
  })
})
