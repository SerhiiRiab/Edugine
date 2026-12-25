import { describe, expect, it } from 'vitest'
import { fromWordCard, isUseTheWordItem, parseUseTheWordLine } from './core'

describe('Use the Word', () => {
  it('parses word | task; the task keeps later separators', () => {
    expect(parseUseTheWordLine('these days | Tell your partner about something | new')).toEqual({ word: 'these days', task: 'Tell your partner about something | new' })
    expect(parseUseTheWordLine('no task')).toBeNull()
    expect(parseUseTheWordLine(' | task')).toBeNull()
  })
  it('validates items', () => {
    expect(isUseTheWordItem({ word: 'milk', task: 'Ask a question with How much.' })).toBe(true)
    expect(isUseTheWordItem({ word: '', task: 'x' })).toBe(false)
    expect(isUseTheWordItem({ front: 'a', back: 'b' })).toBe(false)
  })
  it('turns a Word Cards item into one', () => {
    expect(fromWordCard({ front: ' Near miss ', back: 'Describe a near miss.' })).toEqual({ word: 'Near miss', task: 'Describe a near miss.' })
  })
})
