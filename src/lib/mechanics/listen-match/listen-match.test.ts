import { describe, expect, it } from 'vitest'
import { isListenMatchItem, matchTarget, parseListenMatchLine } from './core'

describe('Listen & Match', () => {
  it('reads lines with and without a match', () => {
    expect(parseListenMatchLine('fifteen')).toEqual({ text: 'fifteen' })
    expect(parseListenMatchLine("It's quarter past three. | 3:15")).toEqual({ text: "It's quarter past three.", match: '3:15' })
    expect(parseListenMatchLine(' | 3:15')).toBeNull()
  })
  it('shows the match, else the text', () => {
    expect(matchTarget({ text: 'fifteen' })).toBe('fifteen')
    expect(matchTarget({ text: "It's quarter past three.", match: '3:15' })).toBe('3:15')
  })
  it('validates items', () => {
    expect(isListenMatchItem({ text: 'fifty' })).toBe(true)
    expect(isListenMatchItem({ text: '' })).toBe(false)
    expect(isListenMatchItem({ text: 'x', audio_url: 'https://evil.example/a.mp3' })).toBe(false)
  })
})
