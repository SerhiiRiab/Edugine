import { describe, expect, it } from 'vitest'
import { cardKind, cardKindInSet, cardText, mainCardKind } from './card-kind'

describe('cardKind', () => {
  it('a word or a short phrase is a word', () => {
    expect(cardKind('relieved')).toBe('word')
    expect(cardKind('on mute')).toBe('word')
    expect(cardKind("If I hadn't…")).toBe('starter')
    expect(cardKind('the more…, the better…')).toBe('starter')
    expect(cardKind('not enough time')).toBe('word')
  })
  it('a line ending in ... or … is a sentence to finish', () => {
    expect(cardKind('The first thing I would do is...')).toBe('starter')
    expect(cardKind('Everything changed when…')).toBe('starter')
  })
  it('a longer finished sentence is a phrase to use', () => {
    expect(cardKind("Can I ask what's driving that hesitation?")).toBe('phrase')
    expect(cardKind('When I asked about their burn rate, they couldn\'t give me a straight answer.')).toBe('phrase')
  })
  it('a longer line with no end punctuation is a topic', () => {
    expect(cardKind('your city in 20 years')).toBe('topic')
    expect(cardKind('A pillow that plays white noise and tracks your sleep quality — €89')).toBe('topic')
  })
})

describe('mainCardKind', () => {
  it('picks the kind most cards have', () => {
    expect(mainCardKind(['a', 'b', 'Three years ago, I was...'])).toBe('word')
    expect(mainCardKind(['I was walking through...', 'Suddenly, someone...', 'luck'])).toBe('starter')
    expect(mainCardKind(['your city in 20 years', 'your job in 10 years'])).toBe('topic')
  })
  it('defaults to word for an empty set', () => {
    expect(mainCardKind([])).toBe('word')
  })
})

describe('cardText', () => {
  it('ends a sentence to finish with one ellipsis', () => {
    expect(cardText('So I decided to...')).toBe('So I decided to…')
    expect(cardText('relieved')).toBe('relieved')
  })
})

describe('cardKindInSet', () => {
  it('short cards of a topic set are topics', () => {
    const set = ['last weekend', 'my first day at work', 'my last holiday']
    expect(cardKindInSet('last weekend', set)).toBe('topic')
    expect(mainCardKind(set)).toBe('topic')
  })
  it('a word set stays words', () => {
    expect(cardKindInSet('relieved', ['relieved', 'proud', 'If I hadn\'t…'])).toBe('word')
  })
})
