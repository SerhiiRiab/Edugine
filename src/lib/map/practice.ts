// Exercises update the map (plan stage 8, variant A; migration 127).
// An activity (content set) carries one map code (`set_map_codes`): a skill
// 'G11.3' or a topic 'G11'. A signed-in student's live lesson result on it
// (live_lesson_results, 106) becomes one piece of evidence (`map_practice`);
// the rules below turn the evidence into a state. Pure, tested
// (practice.test.ts). Rules agreed with the owner, 2026-12-20: exercises are
// practice with hints and retries, not a diagnosis, so they move the map
// more carefully than the test does.

import type { MapState } from './engine'

export type PracticeKind = 'production' | 'recognition'
export type PracticeOutcome = 'success' | 'struggle' | 'neutral'

/** Mechanics whose live result is a score per student, and what it shows:
 *  production = the student writes the answer, recognition = picks it. Only
 *  these can carry a map code. */
export const PRACTICE_KIND: Readonly<Record<string, PracticeKind>> = {
  fill_the_gap: 'production',
  correct_the_mistake: 'production',
  sentence_builder: 'production',
  word_choice: 'recognition',
  find_the_mistake: 'recognition',
  speed_match: 'recognition',
  true_false: 'recognition',
  swipe_battle: 'recognition',
  multiple_choice: 'recognition',
  word_bank: 'recognition',
  sorting: 'recognition',
}

export const canCarryMapCode = (mechanicId: string): boolean => mechanicId in PRACTICE_KIND

/** Fewer answers than this say nothing. */
export const MIN_TOTAL = 3
/** Share right for a success / below which it is a struggle. */
export const SUCCESS_SHARE = 0.8
export const STRUGGLE_SHARE = 0.5

/** correct of total → outcome; null = the result doesn't count. */
export function practiceOutcome(correct: number | null, incorrect: number | null, total: number | null): { outcome: PracticeOutcome; correct: number; total: number } | null {
  if (correct == null || correct < 0) return null
  const t = total != null && total > 0 ? total : incorrect != null ? correct + incorrect : null
  if (t == null || t < MIN_TOTAL) return null
  const c = Math.min(correct, t)
  const share = c / t
  return { outcome: share >= SUCCESS_SHARE ? 'success' : share < STRUGGLE_SHARE ? 'struggle' : 'neutral', correct: c, total: t }
}

export interface PracticeEvidence {
  kind: PracticeKind
  outcome: PracticeOutcome
  sessionId: string
  /** ISO time the student finished the activity. */
  answeredAt: string
}

const KYIV_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' })
/** The calendar day in Kyiv: two lessons the same evening are one day. */
export const kyivDay = (iso: string): string => KYIV_DAY.format(new Date(iso))

/**
 * The state after the evidence. `since` = the last change of this code that
 * wasn't practice (a test, the tutor): only evidence after it counts, so a
 * test result is never argued with by older exercises. `upgrades: false`
 * (a topic seen through one of its skills) only lets evidence lower it.
 *
 *  - Забувається → Знаєте: one production success.
 *  - Не перевірено / Ростете / Впізнаєте → Знаєте: production successes on
 *    2+ different days.
 *  - Знаєте → Забувається: the last two struggles-or-successes are both
 *    struggles, in different lessons (one bad exercise lowers nothing).
 *  - Не перевірено / Ростете → Впізнаєте: any success.
 *  - Не перевірено → Ростете: a struggle.
 * Neutral results (50–79 %) change nothing.
 */
export function applyPractice(
  state: MapState,
  since: string | null,
  evidence: readonly PracticeEvidence[],
  opts: { upgrades: boolean } = { upgrades: true },
): MapState {
  const ev = evidence
    .filter(e => e.outcome !== 'neutral' && (since == null || e.answeredAt > since))
    .sort((a, b) => (a.answeredAt < b.answeredAt ? -1 : a.answeredAt > b.answeredAt ? 1 : 0))
  if (ev.length === 0) return state
  const prodDays = new Set(ev.filter(e => e.kind === 'production' && e.outcome === 'success').map(e => kyivDay(e.answeredAt)))

  if (opts.upgrades) {
    if (state === 'fading' && prodDays.size >= 1) return 'knows'
    if ((state === 'fog' || state === 'border' || state === 'passive') && prodDays.size >= 2) return 'knows'
  }
  if (state === 'knows') {
    const [a, b] = ev.slice(-2)
    if (a && b && a.outcome === 'struggle' && b.outcome === 'struggle' && a.sessionId !== b.sessionId) return 'fading'
    return state
  }
  if (opts.upgrades && (state === 'fog' || state === 'border') && ev.some(e => e.outcome === 'success')) return 'passive'
  if (state === 'fog' && ev.some(e => e.outcome === 'struggle')) return 'border'
  return state
}

/** Speaking (F…) and writing (W…) skills are judged by the tutor, never by exercises. */
export const isTutorJudgedCode = (code: string): boolean => /^[FW]\d/.test(code)

/**
 * An activity's map code as typed (editor, API): cleaned and checked.
 * Empty = no code. `known` = every cluster and node code on the map.
 */
export function checkActivityMapCode(
  raw: string | null | undefined,
  mechanicId: string,
  known: ReadonlySet<string>,
): { code: string | null } | { error: string } {
  const code = (raw ?? '').trim().replace(/^karta:/i, '').trim().toUpperCase()
  if (!code) return { code: null }
  if (!canCarryMapCode(mechanicId)) return { error: `${mechanicId} has no score per student, so it can't carry a map code.` }
  if (!known.has(code)) return { error: `${code} is not a map code.` }
  if (isTutorJudgedCode(code)) return { error: `${code}: speaking and writing are judged by the tutor, not by exercises.` }
  return { code }
}
