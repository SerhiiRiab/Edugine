// Word training in «My Vocabulary» (160, stage 9b). Pure logic, no I/O:
// the schedule (1, 3, 7, 14, 30 days), the exercise for each word and the
// answer check. Used by the trainer (client) and the review action (server).

import { vocabDisplay, type VocabEntry } from '@/lib/lesson-vocabulary'

/** Days to the next review after the 1st…5th right answer in a row. */
export const REVIEW_DAYS = [1, 3, 7, 14, 30] as const
export const MAX_STEP = REVIEW_DAYS.length
/** Words in one training session. */
export const SESSION_SIZE = 15

const DAY_MS = 24 * 60 * 60 * 1000

export interface ReviewState { step: number; known: boolean }

/**
 * The state after one review. Right: one step on, due after REVIEW_DAYS[step];
 * right at the last step (the 30-day review): known. Wrong: back to step 0,
 * due tomorrow.
 */
export function nextReview(step: number, correct: boolean, now: Date): { step: number; known: boolean; dueAt: Date } {
  const s = Math.max(0, Math.min(MAX_STEP, Math.floor(step) || 0))
  if (!correct) return { step: 0, known: false, dueAt: new Date(now.getTime() + DAY_MS) }
  if (s >= MAX_STEP) return { step: MAX_STEP, known: true, dueAt: now }
  return { step: s + 1, known: false, dueAt: new Date(now.getTime() + REVIEW_DAYS[s] * DAY_MS) }
}

/**
 * The exercises, from the mechanics students already know: `match` — pair
 * new words with their meanings (Speed Match); `choose` — the word, pick
 * its meaning (Quiz); `reverse` — the meaning, pick the word; `letters` —
 * build the word from its letters (Sentence Builder tiles); `listen` — hear
 * it and type it (Listen & Type); `gap` — the example with a gap, pick the
 * word; `recall` — the meaning, type the word (Translate It).
 */
export type ExerciseKind = 'match' | 'choose' | 'reverse' | 'letters' | 'listen' | 'gap' | 'recall'

export interface TrainWord extends VocabEntry {
  id: string
  step: number
  /** The recording from the lesson the word came from, if any. */
  audioUrl?: string
}

/** Which exercises suit each step: recognising first, then building, then recalling. */
export const STEP_KINDS: readonly (readonly ExerciseKind[])[] = [
  ['choose'],
  ['reverse', 'choose'],
  ['letters', 'listen'],
  ['gap', 'listen', 'letters'],
  ['recall', 'listen'],
  ['recall'],
]

export interface ExerciseOptions {
  /** The browser can speak, or the word has a recording. */
  canListen: boolean
  /** chooseOptions(...).length — 4 when there are enough other meanings. */
  optionCount: number
  /** wordOptions(...).length — 4 when there are enough other words. */
  wordCount?: number
  /** The example has the word in it (gapSentence is not empty). */
  hasGap?: boolean
}

/**
 * The exercise for a word at this step: one of STEP_KINDS[step] that can be
 * built for it (picked at random, so the same step looks different from
 * session to session), else the nearest easier / harder one that can,
 * else `recall`, which always works.
 */
export function exerciseFor(step: number, opts: ExerciseOptions, rand: () => number = Math.random): ExerciseKind {
  const can = (k: ExerciseKind): boolean => {
    switch (k) {
      case 'choose': return opts.optionCount >= 4
      case 'reverse': return (opts.wordCount ?? 0) >= 4
      case 'gap': return !!opts.hasGap && (opts.wordCount ?? 0) >= 4
      case 'listen': return opts.canListen
      case 'match': return false // grouped by matchGroup, never one word alone
      default: return true
    }
  }
  const s = Math.max(0, Math.min(STEP_KINDS.length - 1, Math.floor(step) || 0))
  const here = STEP_KINDS[s].filter(can)
  if (here.length) return here[Math.floor(rand() * here.length) % here.length]
  for (let d = 1; d < STEP_KINDS.length; d++) {
    for (const t of [s + d, s - d]) {
      const k = STEP_KINDS[t]?.find(can)
      if (k) return k
    }
  }
  return 'recall'
}

/** New words (step 0) to pair up in one Match round: 3–5 of them, else none. */
export function matchGroup(words: TrainWord[], max = 5): TrainWord[] {
  const fresh = words.filter(w => w.step === 0 && meaningOf(w))
  const seen = new Set<string>()
  const group: TrainWord[] = []
  for (const w of fresh) {
    const m = norm(meaningOf(w))
    if (seen.has(m)) continue
    seen.add(m)
    group.push(w)
    if (group.length === max) break
  }
  return group.length >= 3 ? group : []
}

/** 4 words (the right one + 3 others), shuffled; [] if there are too few. */
export function wordOptions(word: TrainWord, pool: TrainWord[], rand: () => number = Math.random): string[] {
  const seen = new Set([norm(word.word)])
  const others: string[] = []
  for (const w of shuffle(pool, rand)) {
    if (w.id === word.id || seen.has(norm(w.word))) continue
    seen.add(norm(w.word))
    others.push(w.word)
    if (others.length === 3) break
  }
  return others.length < 3 ? [] : shuffle([word.word, ...others], rand)
}

/** A phrase as written in the lesson, without the «…» that marks «go on». */
export function bareWord(word: string): string {
  return word.replace(/\s*(\.\.\.|…)\s*$/, '').trim()
}

/** The word to find or build: no «…», no leading «to» of a verb. */
function coreWord(word: string): string {
  const w = bareWord(word)
  const t = w.replace(/^to\s+/i, '')
  return t || w
}

/**
 * The example with the word (or a form of it: works → work) replaced by a
 * gap, '' when the example doesn't have it.
 */
export function gapSentence(example: string | undefined, word: string): string {
  const w = coreWord(word)
  if (!example || !w) return ''
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  const re = new RegExp(`(^|[^\\p{L}])${esc}[\\p{L}]*`, 'iu')
  const m = example.match(re)
  if (!m || m.index === undefined) return ''
  const start = m.index + m[1].length
  return example.slice(0, start) + '_____' + example.slice(m.index + m[0].length)
}

/**
 * Tiles to build the word from: its letters for one word (lowercase; a
 * verb's «to» left out), its words for a phrase; shuffled, never in the
 * right order.
 */
export function letterTiles(word: string, rand: () => number = Math.random): string[] {
  const w = coreWord(word)
  const parts = /\s/.test(w) ? w.split(/\s+/) : [...w.toLowerCase()].filter(c => c.trim())
  if (parts.length < 2) return parts
  for (let i = 0; i < 6; i++) {
    const t = shuffle(parts, rand)
    if (t.join('') !== parts.join('')) return t
  }
  return [...parts.slice(1), parts[0]]
}

/** Whether tiles built in this order make the word. */
export function tilesMakeWord(tiles: string[], word: string): boolean {
  const w = coreWord(word)
  const built = /\s/.test(w) ? tiles.join(' ') : tiles.join('')
  return checkTyped(built, w) === 'right'
}

/** How far a word is: 0 = new … MAX_STEP; a known word counts as MAX_STEP + 1. */
export function stageOf(w: { step?: number; known: boolean }): number {
  return w.known ? MAX_STEP + 1 : Math.max(0, Math.min(MAX_STEP, w.step ?? 0))
}

/**
 * Progress of the whole list, 0–100: every right review moves a word one
 * stage on, a known word is all the way. So the bar grows after each
 * training, not only once a word is known a month later.
 */
export function listProgress(words: { step?: number; known: boolean }[]): number {
  if (!words.length) return 0
  const sum = words.reduce((a, w) => a + stageOf(w), 0)
  return Math.round((sum / (words.length * (MAX_STEP + 1))) * 100)
}

const KYIV = 'Europe/Kyiv'
function kyivDay(d: Date): number {
  const [y, m, dd] = d.toLocaleDateString('en-CA', { timeZone: KYIV }).split('-').map(Number)
  return Date.UTC(y, m - 1, dd) / DAY_MS
}

/** Kyiv calendar days from now to `due`; ≤ 0 = due today. */
export function daysUntil(due: Date, now: Date): number {
  return kyivDay(due) - kyivDay(now)
}

/**
 * The next reviews after today: the nearest day with words due and how many
 * are due that day (not yet known words only). null when none are waiting.
 */
export function nextReviewDay(words: { known: boolean; dueAt?: string | null }[], now: Date): { days: number; count: number } | null {
  let best: number | null = null
  let count = 0
  for (const w of words) {
    if (w.known || !w.dueAt) continue
    const d = daysUntil(new Date(w.dueAt), now)
    if (d <= 0) continue
    if (best === null || d < best) { best = d; count = 1 }
    else if (d === best) count++
  }
  return best === null ? null : { days: best, count }
}

/** What the student sees as the meaning: the translation, else the English explanation. */
export function meaningOf(w: VocabEntry): string {
  return vocabDisplay(w).main
}

/** 4 meanings (the right one + 3 from other words), shuffled; [] if there are too few. */
export function chooseOptions(word: TrainWord, pool: TrainWord[], rand: () => number = Math.random): string[] {
  const right = meaningOf(word)
  const seen = new Set([norm(right)])
  const others: string[] = []
  for (const w of shuffle(pool, rand)) {
    if (w.id === word.id) continue
    const m = meaningOf(w)
    if (!m || seen.has(norm(m))) continue
    seen.add(norm(m))
    others.push(m)
    if (others.length === 3) break
  }
  if (!right || others.length < 3) return []
  return shuffle([right, ...others], rand)
}

export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function norm(s: string): string {
  return s.toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Levenshtein distance, stopping early past `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      best = Math.min(best, cur[j])
    }
    if (best > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

export type TypedResult = 'right' | 'typo' | 'wrong'

/**
 * A typed word against the answer. Case, punctuation and extra spaces don't
 * count; a leading "to " (verbs) or article is optional. One letter off in a
 * word of 5+ letters is a typo: counted as right, the word is shown.
 */
export function checkTyped(typed: string, answer: string): TypedResult {
  const strip = (s: string) => norm(s).replace(/^(to|a|an|the) /, '')
  const t = norm(typed), a = norm(answer)
  if (!t) return 'wrong'
  if (t === a || strip(t) === strip(a)) return 'right'
  if (a.replace(/ /g, '').length >= 5 && distance(strip(t), strip(a), 1) <= 1) return 'typo'
  return 'wrong'
}
