import { describe, expect, it } from 'vitest'
import { keepWordAudio, parseVocabularyLines, readVocabulary, readVocabularyAfter, highlightSegments, validateVocabulary, vocabDisplay, wordsStepSlot, readWordsStepOrder, WORDS_STEP_ID } from './lesson-vocabulary'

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
    expect(r.errors).toEqual(['At most 40 words (phrases are counted apart, up to 20).'])
  })
  it('40 words + 20 phrases fit; 21 phrases do not', () => {
    const words = Array.from({ length: 40 }, (_, i) => ({ word: `w${i}`, meaning: 'm' }))
    const phrases = (n: number) => Array.from({ length: n }, (_, i) => ({ word: `p ${i}`, meaning: 'm', kind: 'phrase' }))
    expect(validateVocabulary([...words, ...phrases(20)]).errors).toEqual([])
    expect(validateVocabulary([...words.slice(0, 5), ...phrases(21)]).errors).toEqual(['At most 20 phrases.'])
  })
  it('kind: phrase is kept, word is the default, others refused', () => {
    const r = validateVocabulary([{ word: "It's not my cup of tea", meaning: 'I don\'t like it', kind: 'phrase' }, { word: 'plot', meaning: 'story', kind: 'word' }])
    expect(r.entries[0].kind).toBe('phrase')
    expect(r.entries[1].kind).toBeUndefined()
    expect(readVocabulary(r.entries)[0].kind).toBe('phrase')
    expect(validateVocabulary([{ word: 'a', meaning: 'b', kind: 'idiom' }]).errors[0]).toContain('"kind"')
  })
  it('pasted «phrase:» lines are phrases', () => {
    const r = parseVocabularyLines("phrase: It's worth watching | you should see it | | варто подивитися\nplot | the story")
    expect(r.entries[0]).toMatchObject({ word: "It's worth watching", kind: 'phrase' })
    expect(r.entries[1].kind).toBeUndefined()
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
    expect(parseVocabularyLines('ok | fine\njust a word').errors).toEqual(['Line 2: use «word | meaning | example | Ukrainian».'])
  })
  it('4th column = the Ukrainian translation', () => {
    expect(parseVocabularyLines('commute | the trip to work | | поїздка на роботу').entries)
      .toEqual([{ word: 'commute', meaning: 'the trip to work', translations: { uk: 'поїздка на роботу' } }])
  })
})

describe('readVocabulary', () => {
  it('drops malformed stored entries', () => {
    expect(readVocabulary([{ word: 'a', meaning: 'b' }, { word: 'x' }, 'z', null])).toEqual([{ word: 'a', meaning: 'b' }])
    expect(readVocabulary(null)).toEqual([])
  })
})

describe('translations', () => {
  it('kept by language code, empties dropped, bad codes refused', () => {
    expect(validateVocabulary([{ word: 'delay', meaning: 'being late', translations: { uk: ' затримка ', pl: '' } }]).entries)
      .toEqual([{ word: 'delay', meaning: 'being late', translations: { uk: 'затримка' } }])
    expect(validateVocabulary([{ word: 'a', meaning: 'b', translations: { Ukrainian: 'x' } }]).errors)
      .toEqual(['Word 1: "translations": "Ukrainian" is not a language code like "uk".'])
    expect(validateVocabulary([{ word: 'a', meaning: 'b', translations: 'x' }]).errors).toHaveLength(1)
  })
  it('vocabDisplay: translation first, English under it; else English', () => {
    expect(vocabDisplay({ word: 'delay', meaning: 'being late', translations: { uk: 'затримка' } })).toEqual({ main: 'затримка', note: 'being late' })
    expect(vocabDisplay({ word: 'delay', meaning: 'being late' })).toEqual({ main: 'being late', note: null })
    expect(vocabDisplay({ word: 'delay', meaning: 'being late', translations: { uk: 'затримка' } }, 'pl')).toEqual({ main: 'being late', note: null })
  })
  it('readVocabulary keeps valid translations', () => {
    expect(readVocabulary([{ word: 'a', meaning: 'b', translations: { uk: 'в' } }])).toEqual([{ word: 'a', meaning: 'b', translations: { uk: 'в' } }])
  })
})

describe('readVocabularyAfter (115)', () => {
  it('keeps valid positions, 0 = off', () => {
    expect(readVocabularyAfter(1)).toBe(1)
    expect(readVocabularyAfter(3)).toBe(3)
    expect(readVocabularyAfter(0)).toBe(0)
  })
  it('falls back to after the warm-up', () => {
    expect(readVocabularyAfter(undefined)).toBe(1)
    expect(readVocabularyAfter(null)).toBe(1)
    expect(readVocabularyAfter(-1)).toBe(1)
    expect(readVocabularyAfter(1.5)).toBe(1)
    expect(readVocabularyAfter(101)).toBe(1)
  })
})

describe('highlightSegments', () => {
  const hit = (ex: string, w: string) => highlightSegments(ex, w).find(s => s.hit)?.text ?? null
  it('finds the word or phrase, case ignored', () => {
    expect(hit('Normally, my life is very predictable.', 'predictable')).toBe('predictable')
    expect(hit('In winter I hardly ever see the sun.', 'hardly ever')).toBe('hardly ever')
    expect(hit('How about watching a comedy tonight?', 'How about + -ing…?')).toBe('How about')
    expect(hit('My new jeans shrank after the first wash.', 'shrink (shrank)')).toBe(null)
  })
  it('falls back to a word that starts like it', () => {
    expect(hit('After a week, I’m slowly settling in.', 'settle in')).toBe('settling')
    expect(hit('The plot centres on Angus.', 'centre on')).toBe('centres')
  })
  it('keeps the rest of the sentence', () => {
    expect(highlightSegments('A white shirt is timeless.', 'timeless').map(s => s.text).join('')).toBe('A white shirt is timeless.')
    expect(highlightSegments('No match here.', 'zebra')).toEqual([{ text: 'No match here.', hit: false }])
  })
})

describe('words step in the editor list', () => {
  const W = WORDS_STEP_ID
  it('places the card after N activities, clamped', () => {
    expect(wordsStepSlot(1, 5)).toBe(1)
    expect(wordsStepSlot(9, 5)).toBe(4)
    expect(wordsStepSlot(0, 5)).toBeNull()
    expect(wordsStepSlot(null, 5)).toBeNull()
    expect(wordsStepSlot(1, 1)).toBeNull()
  })
  it('reads the order back after a drag', () => {
    expect(readWordsStepOrder(['a', 'b', W, 'c'])).toEqual({ activityIds: ['a', 'b', 'c'], after: 2 })
    expect(readWordsStepOrder([W, 'a', 'b'])).toEqual({ activityIds: ['a', 'b'], after: 1 })
    expect(readWordsStepOrder(['a', 'b', 'c', W])).toEqual({ activityIds: ['a', 'b', 'c'], after: 2 })
    expect(readWordsStepOrder(['a', 'b'])).toEqual({ activityIds: ['a', 'b'], after: null })
  })
})

describe('word recordings (audio_url)', () => {
  const BASE = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')}/storage/v1/object/public/lesson-audio/`
  const URL1 = `${BASE}11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.mp3`
  it('keeps only our bucket', () => {
    const v = validateVocabulary([
      { word: 'plot', meaning: 'the story', audio_url: URL1 },
      { word: 'cast', meaning: 'the actors', audio_url: 'https://evil.example/x.mp3' },
    ])
    expect(v.entries[0].audio_url).toBe(URL1)
    expect(v.entries[1].audio_url).toBeUndefined()
    expect(readVocabulary(v.entries)[0].audio_url).toBe(URL1)
  })
  it('a new list keeps the old recordings of the same words', () => {
    const prev = [{ word: 'Plot', meaning: 'x', audio_url: URL1 }]
    const next = keepWordAudio([{ word: 'plot', meaning: 'the story' }, { word: 'cast', meaning: 'actors' }], prev)
    expect(next[0].audio_url).toBe(URL1)
    expect(next[1].audio_url).toBeUndefined()
  })
})
