// Stage 6: what a trial lesson changes on the map (docs/karta/spec.md
// «Урок (етап 6)»). The tutor marks speaking F1–F6 as ✅ knows / ⚠️ border /
// ❌ fog. Speaking outweighs the test for the clusters a speaking skill is
// built on (its prerequisites on the cluster graph):
//   test «knows», speaking ⚠️ or ❌        → «passive»
//   test «passive» / «border», speaking ✅ → «knows»
// Pure; unit-tested in lesson.test.ts.

import type { MapEdge, MapState } from './engine'

export type SpeakingMark = 'knows' | 'border' | 'fog'
export const SPEAKING_CLUSTERS = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'] as const
export const SPEAKING_MARKS: SpeakingMark[] = ['knows', 'border', 'fog']

export interface SuggestedChange {
  code: string
  from: MapState
  to: MapState
  /** the speaking cluster that caused it */
  because: string
}

/** Test clusters a speaking cluster is built on (firm or soft edges into it). */
export function speakingBase(edges: MapEdge[], speaking: string): string[] {
  return edges.filter(e => e.to_code === speaking && !e.from_code.startsWith('F')).map(e => e.from_code)
}

/**
 * Changes the speaking marks imply for the other clusters. When several
 * speaking skills share a base cluster, a ✅ and a ⚠️/❌ disagree: the
 * cautious one (passive) wins only if the cluster is «knows»; a ✅ only lifts
 * passive / border when no speaking skill on that cluster went wrong.
 */
export function suggestLessonChanges(
  edges: MapEdge[],
  current: Record<string, MapState | undefined>,
  speaking: Partial<Record<string, SpeakingMark>>,
): SuggestedChange[] {
  const marksOn = new Map<string, { code: string; mark: SpeakingMark }[]>()
  for (const [f, mark] of Object.entries(speaking)) {
    if (!mark) continue
    for (const base of speakingBase(edges, f)) {
      const list = marksOn.get(base) ?? []
      list.push({ code: f, mark })
      marksOn.set(base, list)
    }
  }

  const out: SuggestedChange[] = []
  for (const [code, marks] of [...marksOn.entries()].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) {
    const state = current[code] ?? 'fog'
    const bad = marks.find(m => m.mark !== 'knows')
    const good = marks.find(m => m.mark === 'knows')
    if (state === 'knows' && bad) out.push({ code, from: state, to: 'passive', because: bad.code })
    else if ((state === 'passive' || state === 'border') && good && !bad) out.push({ code, from: state, to: 'knows', because: good.code })
  }
  return out
}
