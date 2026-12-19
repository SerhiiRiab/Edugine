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

// A topic the test never checks (articles G15, prepositions G16 — no items)
// stays «Не перевірено» even for a strong student (owner, 2026-12-19: «якщо
// людина володіє високим рівнем, треба відмічати їх кольором»). View only,
// like guessFromTopic: in such a topic a skill is drawn «Схоже, знаєте» when
// the student shows a higher level — at least LEVEL_GUESS_MIN_CHECKED checked
// skills above that skill's level, and at least LEVEL_GUESS_MIN_SHARE of them
// known. Speaking topics are left alone (the test can't hear speaking).

export const LEVEL_GUESS_MIN_CHECKED = 6
export const LEVEL_GUESS_MIN_SHARE = 0.7

type T = { code: string; checkMethod: 'test' | 'speaking'; state: MapState; nodes: readonly N[] }

/** Codes of the skills in untested topics to show as a guess from the level. */
export function guessFromLevel(topics: readonly T[]): Set<string> {
  const out = new Set<string>()
  // Checked skills: any stored state but fog (from the test, a lesson or the tutor).
  const checked = topics.flatMap(t => t.nodes)
    .filter(n => n.state !== 'fog' && LEVEL_RANK[n.level] !== undefined)
  const shows = (rank: number) => {
    const above = checked.filter(n => LEVEL_RANK[n.level] > rank)
    return above.length >= LEVEL_GUESS_MIN_CHECKED
      && above.filter(n => n.state === 'knows').length / above.length >= LEVEL_GUESS_MIN_SHARE
  }
  for (const t of topics) {
    if (t.checkMethod !== 'test' || t.state !== 'fog' || t.nodes.some(n => n.state !== 'fog')) continue
    for (const n of t.nodes) {
      const r = LEVEL_RANK[n.level]
      if (r !== undefined && shows(r)) out.add(n.code)
    }
  }
  return out
}
