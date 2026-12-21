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
