// The test checks a topic with one or two tasks, so most skills inside a known
// topic are never asked (60 tasks for 126 skills). For the student's view only
// (owner's decision, 2026-12-14): in a topic the test found «knows», a skill
// not checked whose level is not above a skill shown known is drawn as
// «Схоже, знаєте». Harder skills stay «Не перевірено». Stored states, the
// report and next steps are untouched.

import type { MapState } from './engine'
import { LEVEL_RANK } from './star-layout'

type N = { code: string; level: string; state: MapState }

/** Codes of the skills to show as a guess from their topic. */
export function guessFromTopic(clusterState: MapState, nodes: readonly N[]): Set<string> {
  const out = new Set<string>()
  if (clusterState !== 'knows') return out
  const known = nodes.filter(n => n.state === 'knows').map(n => LEVEL_RANK[n.level]).filter((r): r is number => r !== undefined)
  if (known.length === 0) return out
  const top = Math.max(...known)
  for (const n of nodes) {
    const r = LEVEL_RANK[n.level]
    if (n.state === 'fog' && r !== undefined && r <= top) out.add(n.code)
  }
  return out
}
