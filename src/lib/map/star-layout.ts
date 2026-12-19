// Layout of the star map (/student/map), ported from the clickable prototype
// («Карта компетенцій: прототип»). Pure: positions only, no DOM.
//
// Geography = difficulty, and it never moves: the basics sit in the centre,
// harder topics further out. Each cluster goes on one of four rings by the
// average CEFR level of its skills (map_nodes.level): basics (A1–B1), B1,
// upper B1, B2, and — once the map has such skills — C1 and C2 further out
// (rings without clusters aren't drawn, so today's A2–B2 map looks the same). On a ring, clusters keep the order of map_clusters.position,
// so grammar, vocabulary, speaking and reading stay in their own sectors.
// Progress is shown by colour only.
// Each cluster is a constellation: its nodes sit on a small circle in the
// order they are learned (prerequisites first).

import type { MapEdge, MapState } from './engine'

export type Territory = 'k' | 'd' | 'x'

export interface LayoutClusterIn {
  code: string
  state: MapState
  nodes: { code: string; level: string }[]
}

export interface LayoutNode { code: string; x: number; y: number }

export interface LayoutCluster {
  code: string
  territory: Territory
  ring: number
  /** Centre in map units (the map is 1000×1000 around (500, 500)). */
  x: number
  y: number
  /** Radius of the node circle: labels go below it. */
  radius: number
  /** Learning order, offsets from the cluster centre. */
  nodes: LayoutNode[]
  /** Edges between nodes of this cluster. */
  edges: { from: string; to: string; soft: boolean }[]
}

export interface LayoutRing {
  index: number
  r: number
  label: string
  /** Where to write the label: halfway between two clusters, near the top. */
  labelX: number
  labelY: number
}

export interface StarLayout {
  clusters: LayoutCluster[]
  /** Only rings that hold a cluster. */
  rings: LayoutRing[]
  /** Radius of the outermost ring in use (at least the B2 ring's 500):
   *  the full view is sized from it. */
  outer: number
}

export const CENTRE = 500

/** Ring by the average level of a cluster's skills. */
export const RINGS = [
  { r: 160, label: 'Основа', upTo: 0.8 },
  { r: 285, label: 'B1', upTo: 1.15 },
  { r: 380, label: 'Верхній B1', upTo: 1.45 },
  { r: 500, label: 'B2', upTo: 2.5 },
  { r: 620, label: 'C1', upTo: 3.5 },
  { r: 740, label: 'C2', upTo: Infinity },
] as const

export const LEVEL_RANK: Record<string, number> = { A1: -1, A2: 0, B1: 1, 'B1+': 1.5, B2: 2, C1: 3, C2: 4 }

/** Student-facing levels for the filter, easiest first: B1+ belongs to B1.
 *  The filter shows only the levels the map has skills of. */
export const LEVEL_BANDS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type LevelBand = typeof LEVEL_BANDS[number]
/** How far out the map opens (2026-12-19, owner: the whole sky with the C1 /
 *  C2 rings was too small to read). The student's level and the next one stay
 *  in view: A1 / A2 up to the upper-B1 ring, B1 up to B2, B2 up to C1. No
 *  level (all closed) or C1 / C2 → the whole map. Never past `outer`.
 *  `compact` (a phone-wide map) stops one ring earlier: the student's own level. */
const HOME_RING: Record<LevelBand, number> = { A1: 380, A2: 380, B1: 500, B2: 620, C1: Infinity, C2: Infinity }
const HOME_RING_COMPACT: Record<LevelBand, number> = { A1: 285, A2: 285, B1: 380, B2: 500, C1: 620, C2: Infinity }
export function homeRadius(level: LevelBand | null, outer: number, compact = false): number {
  return Math.min(outer, level ? (compact ? HOME_RING_COMPACT : HOME_RING)[level] : Infinity)
}

export function levelBand(level: string): LevelBand | null {
  if (level === 'B1+') return 'B1'
  return (LEVEL_BANDS as readonly string[]).includes(level) ? level as LevelBand : null
}

export function territoryOf(state: MapState): Territory {
  return state === 'knows' ? 'k' : state === 'fog' ? 'x' : 'd'
}

export function ringOf(levels: string[]): number {
  const ranks = levels.map(l => LEVEL_RANK[l]).filter((r): r is number => r !== undefined)
  const avg = ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : 1
  return RINGS.findIndex(r => avg < r.upTo)
}

/** Nodes in learning order: every in-cluster prerequisite before the node. */
export function learningOrder(nodes: { code: string }[], edges: MapEdge[]): string[] {
  const inCluster = new Set(nodes.map(n => n.code))
  const pre = new Map<string, string[]>()
  for (const e of edges) {
    if (!inCluster.has(e.from_code) || !inCluster.has(e.to_code)) continue
    pre.set(e.to_code, [...(pre.get(e.to_code) ?? []), e.from_code])
  }
  const done = new Set<string>()
  const out: string[] = []
  const visit = (code: string) => {
    if (done.has(code)) return
    done.add(code)
    for (const p of pre.get(code) ?? []) visit(p)
    out.push(code)
  }
  nodes.forEach(n => visit(n.code))
  return out
}

const TAU = 2 * Math.PI
// Rounded: the same string on the server and in the browser (hydration).
const round = (v: number) => Math.round(v * 10) / 10

export function starLayout(clusters: LayoutClusterIn[], nodeEdges: MapEdge[]): StarLayout {
  const n = clusters.length || 1
  const placed = clusters.map((c, i) => {
    const order = learningOrder(c.nodes, nodeEdges)
    const m = order.length
    const radius = m <= 4 ? 24 : 31
    const pos = new Set(order)
    return {
      code: c.code,
      territory: territoryOf(c.state),
      ring: ringOf(c.nodes.map(x => x.level)),
      ideal: (i / n) * TAU - Math.PI / 2,
      x: CENTRE,
      y: CENTRE,
      radius,
      nodes: order.map((code, j) => {
        const a = -Math.PI / 2 + (j / Math.max(m, 1)) * TAU
        return { code, x: round(radius * Math.cos(a)), y: round(radius * Math.sin(a)) }
      }),
      edges: nodeEdges
        .filter(e => pos.has(e.from_code) && pos.has(e.to_code))
        .map(e => ({ from: e.from_code, to: e.to_code, soft: e.kind === 'soft' })),
    }
  })

  const rings: LayoutRing[] = []
  // Spread each ring evenly, rotated so clusters stay near their own angle
  // (keeps the sectors: grammar, vocabulary, speaking, reading).
  RINGS.forEach((ring, k) => {
    const on = placed.filter(c => c.ring === k).sort((a, b) => a.ideal - b.ideal)
    const m = on.length
    if (!m) return
    let sx = 0, sy = 0
    on.forEach((c, j) => {
      const d = c.ideal - (j / m) * TAU
      sx += Math.cos(d)
      sy += Math.sin(d)
    })
    // Rotate the ring a little (within half a slot) so its constellations
    // don't sit right on top of those already placed on inner rings.
    const base = Math.atan2(sy, sx)
    const slot = TAU / m
    const inner = placed.filter(c => c.ring < k)
    let off = base, best = -Infinity
    for (let t = -4; t <= 4; t++) {
      const o = base + (t / 8) * slot
      let min = Infinity
      on.forEach((_, j) => {
        const x = CENTRE + ring.r * Math.cos(o + j * slot), y = CENTRE + ring.r * Math.sin(o + j * slot)
        for (const c of inner) min = Math.min(min, Math.hypot(c.x - x, c.y - y))
      })
      const score = Math.min(min, 170) - Math.abs(t) * 2 // clear enough → stay near the sectors
      if (score > best) { best = score; off = o }
    }
    on.forEach((c, j) => {
      const a = off + (j / m) * TAU
      c.x = round(CENTRE + ring.r * Math.cos(a))
      c.y = round(CENTRE + ring.r * Math.sin(a))
    })
    const gaps = on.map((_, j) => off + ((j + 0.5) / m) * TAU)
    const dist = (a: number) => Math.abs((((a + Math.PI / 2) % TAU) + 3 * Math.PI) % TAU - Math.PI)
    const la = gaps.reduce((best, a) => (dist(a) < dist(best) ? a : best), gaps[0])
    rings.push({ index: k, r: ring.r, label: ring.label, labelX: round(CENTRE + ring.r * Math.cos(la)), labelY: round(CENTRE + ring.r * Math.sin(la)) })
  })

  return {
    clusters: placed.map(({ ideal: _ideal, ...c }) => c),
    rings,
    outer: Math.max(500, ...rings.map(r => r.r)),
  }
}
