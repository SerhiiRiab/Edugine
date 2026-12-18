import { describe, expect, it } from 'vitest'
import { parseVocabularyLines, readVocabulary, validateVocabulary } from './lesson-vocabulary'

describe('validateVocabulary', () => {
  it('empty list is fine', () => {
    expect(validateVocabulary([])).toEqual({ entries: [], errors: [], warnings: [] })
  })
  it('trims, keeps example only when given', () => {
    expect(validateVocabulary([{ word: '  set off ', meaning: 'to start a journey', example: '' }, { word: 'delay', meaning: 'затримка', example: ' The flight was delayed. ' }]).entries)
      .toEqual([{ word: 'set off', meaning: 'to start a journey' }, { word: 'delay', meaning: 'затримка', example: 'The flight was delayed.' }])
  })
  it('41 words → error', () => {
    const r = validateVocabulary(Array.from({ length: 41 }, (_, i) => ({ word: `w${i}`, meaning: 'm' })))
    expect(r.errors).toEqual(['At most 40 words in "vocabulary".'])
  })
  it('missing meaning → error, nothing saved', () => {
    const r = validateVocabulary([{ word: 'a', meaning: 'b' }, { word: 'commute' }])
    expect(r.errors).toEqual(['Word 2 (commute): "meaning" is required.'])
    expect(r.entries).toEqual([])
  })
  it('too long, not text, not an array', () => {
    expect(validateVocabulary([{ word: 'x'.repeat(81), meaning: 'm' }]).errors).toHaveLength(1)
    expect(validateVocabulary([{ word: 'w', meaning: 'm', example: 5 }]).errors).toEqual(['Word 1: "example" must be text.'])
    expect(validateVocabulary('words').errors).toHaveLength(1)
  })
  it('a repeated word (case ignored) is a warning', () => {
    const r = validateVocabulary([{ word: 'Delay', meaning: 'a' }, { word: 'delay', meaning: 'b' }])
    expect(r.errors).toEqual([])
    expect(r.entries).toHaveLength(2)
    expect(r.warnings).toEqual(['Word 2: "delay" is already in the list.'])
  })
})

describe('parseVocabularyLines', () => {
  it('reads word | meaning | example, skips empty lines', () => {
    expect(parseVocabularyLines('commute | щоденна поїздка | My commute is long.\n\nrun late|запізнюватися').entries)
      .toEqual([{ word: 'commute', meaning: 'щоденна поїздка', example: 'My commute is long.' }, { word: 'run late', meaning: 'запізнюватися' }])
  })
  it('a line without | is an error', () => {
    expect(parseVocabularyLines('ok | fine\njust a word').errors).toEqual(['Line 2: use «word | meaning | example».'])
  })
})

describe('readVocabulary', () => {
  it('drops malformed stored entries', () => {
    expect(readVocabulary([{ word: 'a', meaning: 'b' }, { word: 'x' }, 'z', null])).toEqual([{ word: 'a', meaning: 'b' }])
    expect(readVocabulary(null)).toEqual([])
  })
})
