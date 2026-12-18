// Lesson vocabulary (111): the lesson's key words, `lessons.vocabulary`
// = [{ word, meaning, example? }]. Pure: used by the lesson import / API,
// the editor's server action and the editor itself. Not shown to students yet
// (the lesson summary, 4a, will use it).

export const VOCAB_LIMITS = { words: 40, word: 80, meaning: 200, example: 300 } as const

export interface VocabEntry {
  word: string
  /** An explanation or a translation. */
  meaning: string
  example?: string
}

export interface VocabResult {
  entries: VocabEntry[]
  errors: string[]
  warnings: string[]
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

/**
 * Validate a vocabulary list (JSON). Every problem is reported, numbered from
 * 1; a word repeated (case ignored) is only a warning.
 */
export function validateVocabulary(input: unknown): VocabResult {
  const errors: string[] = []
  const warnings: string[] = []
  if (!Array.isArray(input)) return { entries: [], errors: ['"vocabulary" must be an array of { "word", "meaning", "example" }.'], warnings }
  if (input.length > VOCAB_LIMITS.words) {
    return { entries: [], errors: [`At most ${VOCAB_LIMITS.words} words in "vocabulary".`], warnings }
  }
  const entries: VocabEntry[] = []
  const seen = new Set<string>()
  input.forEach((raw, i) => {
    const at = `Word ${i + 1}`
    if (!isObj(raw)) { errors.push(`${at}: must be an object { "word", "meaning", "example" }.`); return }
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
    if (errors.length > before) return
    const key = word.toLowerCase()
    if (seen.has(key)) warnings.push(`${at}: "${word}" is already in the list.`)
    seen.add(key)
    entries.push(example ? { word, meaning, example } : { word, meaning })
  })
  return { entries: errors.length ? [] : entries, errors, warnings }
}

/** Pasted lines «word | meaning | example» (example optional) → entries + per-line errors. */
export function parseVocabularyLines(text: string): VocabResult {
  const rows: unknown[] = []
  const errors: string[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const [word, meaning, ...rest] = line.split('|')
    if (meaning === undefined) { errors.push(`Line ${i + 1}: use «word | meaning | example».`); return }
    rows.push({ word, meaning, example: rest.join('|') })
  })
  if (errors.length) return { entries: [], errors, warnings: [] }
  return validateVocabulary(rows)
}

/** A stored value (jsonb) → entries, dropping anything malformed. */
export function readVocabulary(value: unknown): VocabEntry[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(isObj)
    .map(v => ({ word: clean(v.word), meaning: clean(v.meaning), example: clean(v.example) }))
    .filter(v => v.word && v.meaning)
    .map(v => (v.example ? v : { word: v.word, meaning: v.meaning }))
}
