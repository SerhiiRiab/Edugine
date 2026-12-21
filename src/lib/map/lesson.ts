// Stage 3a (owner, 2026-12-21): after a lesson the tutor marks single skills
// (map nodes), not whole topics, in any of the four states. No automatic
// suggestions for other topics any more: the tutor marks what they saw.
// A topic follows its skills (topicFromSkills). A tutor's mark is firm (not
// «Схоже, знаєте»); live exercises can move it again later by their own rules
// (practice.ts counts only evidence after the last non-practice change).
// Pure; unit-tested in lesson.test.ts.

import type { MapState } from './engine'

/** What a tutor can set: a skill they saw. «Не перевірено» (fog) is not a mark. */
export const TUTOR_MARKS: MapState[] = ['knows', 'passive', 'border', 'fading']

/**
 * A topic's state from its skills' states. Skills nobody checked (no stored
 * state) count as the topic's current state when the topic is known or
 * passive — the test asks one or two tasks per topic, so one tutor mark must
 * not pull a known topic down by itself.
 *   every skill knows          → knows
 *   any skill fading           → fading
 *   any skill border, or a mix with unchecked ones → border
 *   otherwise (knows + passive) → passive
 *   all unchecked              → unchanged
 */
export function topicFromSkills(topic: MapState, skills: (MapState | undefined)[]): MapState {
  const fill: MapState | undefined = topic === 'knows' || topic === 'passive' ? topic : undefined
  const s = skills.map(x => (x === undefined || x === 'fog' ? fill ?? 'fog' : x))
  if (s.length === 0 || s.every(x => x === 'fog')) return topic
  if (s.every(x => x === 'knows')) return 'knows'
  if (s.includes('fading')) return 'fading'
  if (s.includes('border') || s.includes('fog')) return 'border'
  return 'passive'
}

export interface MapChange { scope: 'node' | 'cluster'; code: string; state: MapState; prev: MapState }

/**
 * Every change the tutor's marks make: the marked skills (only when the state
 * really changes) and each touched topic, recomputed from its skills.
 * Marks on unknown codes or with a state outside TUTOR_MARKS are ignored.
 */
export function tutorChanges(
  marks: Record<string, MapState | undefined>,
  map: { nodesOf: ReadonlyMap<string, string[]>; clusterOf: ReadonlyMap<string, string> },
  nodeStates: ReadonlyMap<string, MapState>,
  clusterStates: ReadonlyMap<string, MapState>,
): MapChange[] {
  const out: MapChange[] = []
  const after = new Map(nodeStates)
  const touched = new Set<string>()
  for (const [code, state] of Object.entries(marks)) {
    const cluster = map.clusterOf.get(code)
    if (!cluster || !state || !TUTOR_MARKS.includes(state)) continue
    const prev = nodeStates.get(code) ?? 'fog'
    after.set(code, state)
    touched.add(cluster)
    if (prev !== state) out.push({ scope: 'node', code, state, prev })
  }
  for (const cluster of [...touched].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const prev = clusterStates.get(cluster) ?? 'fog'
    const state = topicFromSkills(prev, (map.nodesOf.get(cluster) ?? []).map(n => after.get(n)))
    if (state !== prev) out.push({ scope: 'cluster', code: cluster, state, prev })
  }
  return out
}

/**
 * The skills a lesson trains, for the form after it: its map codes and its
 * activities' codes, a topic code standing for all its skills. Unknown codes
 * are dropped; order kept, no repeats.
 */
export function lessonSkillCodes(
  codes: readonly string[],
  map: { nodesOf: ReadonlyMap<string, string[]>; clusterOf: ReadonlyMap<string, string> },
): string[] {
  const out: string[] = []
  const add = (c: string) => { if (!out.includes(c)) out.push(c) }
  for (const code of codes) {
    if (map.clusterOf.has(code)) add(code)
    else for (const n of map.nodesOf.get(code) ?? []) add(n)
  }
  return out
}

export interface ExerciseResult { code: string; kind: 'production' | 'recognition'; correct: number; total: number }
export interface ExerciseHint { correct: number; total: number; production: boolean; mark?: MapState }

/**
 * A student's exercise results in one lesson → a hint per skill: correct of
 * total over its activities, and the mark to start from when it says enough
 * (≥ 3 answers): ≥ 80 % right → Knows if they wrote answers, else Passive;
 * < 50 % → Border; in between nothing (the tutor decides). A topic code gives
 * its hint to every skill of the topic that has none of its own.
 */
export function exerciseHints(
  results: readonly ExerciseResult[],
  map: { nodesOf: ReadonlyMap<string, string[]>; clusterOf: ReadonlyMap<string, string> },
): Record<string, ExerciseHint> {
  const sum = new Map<string, { correct: number; total: number; production: boolean }>()
  for (const r of results) {
    if (!(r.total > 0)) continue
    const s = sum.get(r.code) ?? { correct: 0, total: 0, production: false }
    s.correct += Math.min(r.correct, r.total); s.total += r.total
    s.production ||= r.kind === 'production'
    sum.set(r.code, s)
  }
  const hint = (s: { correct: number; total: number; production: boolean }): ExerciseHint => {
    const share = s.correct / s.total
    const mark: MapState | undefined = s.total < 3 ? undefined
      : share >= 0.8 ? (s.production ? 'knows' : 'passive') : share < 0.5 ? 'border' : undefined
    return mark ? { ...s, mark } : { ...s }
  }
  const out: Record<string, ExerciseHint> = {}
  for (const [code, s] of sum) if (map.clusterOf.has(code)) out[code] = hint(s)
  for (const [code, s] of sum) {
    if (map.clusterOf.has(code)) continue
    for (const n of map.nodesOf.get(code) ?? []) if (!out[n]) out[n] = hint(s)
  }
  return out
}
