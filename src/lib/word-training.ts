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

export type ExerciseKind = 'choose' | 'listen' | 'recall'

export interface TrainWord extends VocabEntry {
  id: string
  step: number
  /** The recording from the lesson the word came from, if any. */
  audioUrl?: string
}

/**
 * Which exercise a word gets, from the mechanics students already know:
 * a new word — pick its meaning (like Quiz); then hear it and type it (like
 * Listen & Type); well-known words — see the meaning and type the word (like
 * Translate It). `choose` needs 3 other meanings to pick from.
 */
export function exerciseFor(step: number, opts: { canListen: boolean; optionCount: number }): ExerciseKind {
  if (step <= 1 && opts.optionCount >= 4) return 'choose'
  if (step <= 3 && opts.canListen) return 'listen'
  return 'recall'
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
