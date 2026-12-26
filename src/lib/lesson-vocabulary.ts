// Lesson vocabulary (111): the lesson's key words, `lessons.vocabulary`
// = [{ word, meaning, example?, translations? }] — meaning in simple English,
// translations by language code (uk now; other languages when the site is
// localized). Pure: used by the lesson import / API,
// the editor's server action and the editor itself. Not shown to students yet
// (the lesson summary, 4a, will use it).

import { isLessonAudioUrl } from '@/lib/lesson-audio'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

/** words = single words, phrases = useful phrases (owner, 2026-12-26: 40 + 20; the DB allows 60, 155). */
export const VOCAB_LIMITS = { words: 40, phrases: 20, word: 80, meaning: 200, example: 300, languages: 10 } as const

/** The school's language: the editor's translation column, shown to students first. */
export const VOCAB_UI_LANG = 'uk'

const LANG_RE = /^[a-z]{2}(-[A-Z]{2})?$/

export interface VocabEntry {
  word: string
  /** A short explanation in simple English — readable whatever the student's language. */
  meaning: string
  example?: string
  /** Translations by language code: { "uk": "…" }; more languages later (localization). */
  translations?: Record<string, string>
  /** Our recording of the word (lesson-audio bucket); none = the browser's voice. */
  audio_url?: string
  /** A useful phrase («It's not my cup of tea»), shown in its own block; absent = a word. */
  kind?: 'phrase'
}

export const isPhrase = (e: { kind?: string }) => e.kind === 'phrase'

/**
 * What a student sees for a word in their language: the translation when
 * there is one, with the English explanation under it; else the explanation.
 */
export function vocabDisplay(e: VocabEntry, lang: string = VOCAB_UI_LANG): { main: string; note: string | null } {
  const t = e.translations?.[lang]
  return t ? { main: t, note: e.meaning !== t ? e.meaning : null } : { main: e.meaning, note: null }
}

/** { lang: text } → trimmed, empties dropped; null = invalid (message in `err`). */
function cleanTranslations(v: unknown, err: (m: string) => void): Record<string, string> | null {
  if (v === undefined || v === null) return {}
  if (!isObj(v)) { err('"translations" must be an object like { "uk": "…" }.'); return null }
  const out: Record<string, string> = {}
  for (const [lang, text] of Object.entries(v)) {
    if (!LANG_RE.test(lang)) { err(`"translations": "${lang}" is not a language code like "uk".`); return null }
    if (text !== null && typeof text !== 'string') { err(`"translations.${lang}" must be text.`); return null }
    const t = clean(text)
    if (t.length > VOCAB_LIMITS.meaning) { err(`"translations.${lang}" must be ${VOCAB_LIMITS.meaning} characters or less.`); return null }
    if (t) out[lang] = t
  }
  if (Object.keys(out).length > VOCAB_LIMITS.languages) { err(`At most ${VOCAB_LIMITS.languages} translations per word.`); return null }
  return out
}

function entryOf(word: string, meaning: string, example: string, translations: Record<string, string>, audio?: unknown, kind?: unknown): VocabEntry {
  return {
    word, meaning,
    ...(kind === 'phrase' ? { kind: 'phrase' as const } : {}),
    ...(example ? { example } : {}),
    ...(Object.keys(translations).length ? { translations } : {}),
    ...(isLessonAudioUrl(audio) ? { audio_url: audio } : {}),
  }
}

/**
 * Saving a new word list keeps each word's recording: a word with no
 * `audio_url` takes the one it had before (same word, case ignored), so the
 * editor or a PUT that doesn't send it never drops recordings.
 */
export function keepWordAudio(next: VocabEntry[], prev: VocabEntry[]): VocabEntry[] {
  const had = new Map(prev.filter(e => e.audio_url).map(e => [e.word.toLowerCase(), e.audio_url!]))
  return next.map(e => (e.audio_url || !had.has(e.word.toLowerCase()) ? e : { ...e, audio_url: had.get(e.word.toLowerCase()) }))
}

export interface VocabResult {
  entries: VocabEntry[]
  errors: string[]
  warnings: string[]
}


/**
 * Validate a vocabulary list (JSON). Every problem is reported, numbered from
 * 1; a word repeated (case ignored) is only a warning.
 */
export function validateVocabulary(input: unknown): VocabResult {
  const errors: string[] = []
  const warnings: string[] = []
  if (!Array.isArray(input)) return { entries: [], errors: ['"vocabulary" must be an array of { "word", "meaning", "example" }.'], warnings }
  if (input.length > VOCAB_LIMITS.words + VOCAB_LIMITS.phrases) {
    return { entries: [], errors: [`At most ${VOCAB_LIMITS.words} words and ${VOCAB_LIMITS.phrases} phrases in "vocabulary".`], warnings }
  }
  const entries: VocabEntry[] = []
  const seen = new Set<string>()
  input.forEach((raw, i) => {
    const at = `Word ${i + 1}`
    if (!isObj(raw)) { errors.push(`${at}: must be an object { "word", "meaning", "example" }.`); return }
    if (raw.kind !== undefined && raw.kind !== null && raw.kind !== 'word' && raw.kind !== 'phrase') {
      errors.push(`${at}: "kind" must be "word" or "phrase".`)
      return
    }
    if (raw.example !== undefined && raw.example !== null && typeof raw.example !== 'string') {
      errors.push(`${at}: "example" must be text.`)
      return
    }
    const word = clean(raw.word)
    const meaning = clean(raw.meaning)
    const example = clean(raw.example)
    const before = errors.length
    if (!word) errors.push(`${at}: "word" is required.`)
    else if (word.length > VOCAB_LIMITS.word) errors.push(`${at}: "word" must be ${VOCAB_LIMITS.word} characters or less.`)
    if (!meaning) errors.push(`${at}${word ? ` (${word})` : ''}: "meaning" is required.`)
    else if (meaning.length > VOCAB_LIMITS.meaning) errors.push(`${at}: "meaning" must be ${VOCAB_LIMITS.meaning} characters or less.`)
    if (example.length > VOCAB_LIMITS.example) errors.push(`${at}: "example" must be ${VOCAB_LIMITS.example} characters or less.`)
    const translations = cleanTranslations(raw.translations, m => errors.push(`${at}: ${m}`))
    if (errors.length > before || !translations) return
    const key = word.toLowerCase()
    if (seen.has(key)) warnings.push(`${at}: "${word}" is already in the list.`)
    seen.add(key)
    entries.push(entryOf(word, meaning, example, translations, raw.audio_url, raw.kind))
  })
  const phrases = entries.filter(isPhrase).length
  if (entries.length - phrases > VOCAB_LIMITS.words) errors.push(`At most ${VOCAB_LIMITS.words} words (phrases are counted apart, up to ${VOCAB_LIMITS.phrases}).`)
  if (phrases > VOCAB_LIMITS.phrases) errors.push(`At most ${VOCAB_LIMITS.phrases} phrases.`)
  return { entries: errors.length ? [] : entries, errors, warnings }
}

/** Pasted lines «word | meaning | example | Ukrainian» (the last two optional) → entries + per-line errors. */
export function parseVocabularyLines(text: string): VocabResult {
  const rows: unknown[] = []
  const errors: string[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const [first, meaning, example, uk] = line.split('|')
    if (meaning === undefined) { errors.push(`Line ${i + 1}: use «word | meaning | example | Ukrainian».`); return }
    // «phrase: It's not my cup of tea | …» = a useful phrase.
    const m = /^\s*phrase\s*:\s*/i.exec(first)
    const word = m ? first.slice(m[0].length) : first
    rows.push({ word, meaning, example: example ?? '', translations: { [VOCAB_UI_LANG]: uk ?? '' }, ...(m ? { kind: 'phrase' } : {}) })
  })
  if (errors.length) return { entries: [], errors, warnings: [] }
  return validateVocabulary(rows)
}

/** A stored value (jsonb) → entries, dropping anything malformed. */
export function readVocabulary(value: unknown): VocabEntry[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(isObj)
    .map(v => ({ word: clean(v.word), meaning: clean(v.meaning), example: clean(v.example), translations: cleanTranslations(v.translations, () => {}) ?? {}, audio: v.audio_url, kind: v.kind }))
    .filter(v => v.word && v.meaning)
    .map(v => entryOf(v.word, v.meaning, v.example, v.translations, v.audio, v.kind))
}

/** Id of the «Lesson words» card in the editor's activity list. */
export const WORDS_STEP_ID = '__lesson_words__'

/**
 * Where the «Lesson words» card sits in the editor's activity list: after
 * `after` activities (1 … count − 1), or null when it isn't in the flow
 * (0 = Vocabulary button only, null = setting unavailable, < 2 activities).
 */
export function wordsStepSlot(after: number | null, count: number): number | null {
  if (after === null || after < 1 || count < 2) return null
  return Math.min(after, count - 1)
}

/**
 * After a drag in the editor: the new activity order and the new
 * `vocabulary_after` (the card can't be first or last — it stays in the flow).
 */
export function readWordsStepOrder(order: string[]): { activityIds: string[]; after: number | null } {
  const activityIds = order.filter(id => id !== WORDS_STEP_ID)
  const at = order.indexOf(WORDS_STEP_ID)
  if (at < 0 || activityIds.length < 2) return { activityIds, after: null }
  return { activityIds, after: Math.min(Math.max(at, 1), activityIds.length - 1) }
}

/** Where the live lesson shows the words as their own step (115): after
 *  activity N (1-based), 0 = not automatically. Default 1 = after the warm-up. */
export const VOCAB_AFTER_DEFAULT = 1
export const VOCAB_AFTER_MAX = 100

export function readVocabularyAfter(value: unknown): number {
  if (value === null || value === undefined || value === '') return VOCAB_AFTER_DEFAULT
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(n) && n >= 0 && n <= VOCAB_AFTER_MAX ? n : VOCAB_AFTER_DEFAULT
}

/**
 * The example split so the word itself can be highlighted. Tries the whole
 * word / phrase first (case ignored; "(shrank)", "…", "+ -ing" dropped), then
 * a word starting like its longest part (settle in → settling). No match =
 * one plain segment.
 */
export function highlightSegments(example: string, word: string): { text: string; hit: boolean }[] {
  const plain = [{ text: example, hit: false }]
  if (!example || !word) return plain
  const clean = word
    .replace(/\(.*?\)/g, ' ')
    .replace(/\+.*$/, ' ')
    .replace(/…|\.\.\.|\?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return plain
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const tryRe = (re: RegExp) => {
    const m = re.exec(example)
    if (!m || !m[0]) return null
    return [
      { text: example.slice(0, m.index), hit: false },
      { text: m[0], hit: true },
      { text: example.slice(m.index + m[0].length), hit: false },
    ].filter(s => s.text)
  }
  const whole = tryRe(new RegExp(`(?<![\\p{L}])${esc(clean)}(?![\\p{L}])`, 'iu'))
  if (whole) return whole
  const longest = clean.split(/[\s/]+/).filter(w => w.length >= 4).sort((a, b) => b.length - a.length)[0]
  if (!longest) return plain
  const stem = longest.length > 5 ? longest.slice(0, -2) : longest.slice(0, -1)
  return tryRe(new RegExp(`(?<![\\p{L}])${esc(stem)}[\\p{L}'’-]*`, 'iu')) ?? plain
}
