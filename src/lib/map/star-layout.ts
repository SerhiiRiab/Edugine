// Layout of the star map (/student/map), ported from the clickable prototype
// («Карта компетенцій: прототип»). Pure: positions only, no DOM.
//
// - Each cluster is a constellation; its nodes sit on a small circle in the
//   order they are learned (prerequisites first).
// - Clusters go on three rings around the centre: known (gold core), in
//   progress (passive / border / fading), not seen yet (fog, outer ring).
//   Each cluster keeps roughly its own angle, so the map doesn't reshuffle
//   much as the student grows.
// - Two smooth outlines: the edge of what is known ("межа засвоєного") and
//   the outer edge of everything seen.

import type { MapEdge, MapState } from './engine'

export type Territory = 'k' | 'd' | 'x'

export interface LayoutClusterIn {
  code: string
  state: MapState
  nodes: { code: string }[]
}

export interface LayoutNode { code: string; x: number; y: number }

export interface LayoutCluster {
  code: string
  territory: Territory
  /** Centre in map units (the map is 1000×1000 around (500, 500)). */
  x: number
  y: number
  ang: number
  /** Radius of the node circle: labels go below it. */
  radius: number
  /** Learning order, offsets from the cluster centre. */
  nodes: LayoutNode[]
  /** Edges between nodes of this cluster (offsets). */
  edges: { from: string; to: string; soft: boolean }[]
}

export interface StarLayout {
  clusters: LayoutCluster[]
  /** Outline of the known core; '' when nothing is known yet. */
  front: string
  /** Outline of everything the test has seen. */
  outer: string
  frontLabelY: number
}

export const CENTRE = 500
const RINGS: Record<Territory, number> = { k: 175, d: 320, x: 445 }

export function territoryOf(state: MapState): Territory {
  return state === 'knows' ? 'k' : state === 'fog' ? 'x' : 'd'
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

function blob(set: LayoutCluster[], pad: number, sigma: number, floor: number): string {
  const K = 96
  const raw: number[] = []
  for (let i = 0; i < K; i++) {
    const th = (i / K) * TAU - Math.PI / 2
    let r = floor
    for (const c of set) {
      const d = Math.abs((((th - c.ang) % TAU) + 3 * Math.PI) % TAU - Math.PI)
      const R = Math.hypot(c.x - CENTRE, c.y - CENTRE) + pad
      r = Math.max(r, R * Math.exp(-(d * d) / (2 * sigma * sigma)))
    }
    raw.push(r)
  }
  const smooth = raw.map((_, i) => {
    let v = 0
    for (let k = -3; k <= 3; k++) v += raw[(i + k + K) % K]
    return v / 7
  })
  const pts = smooth.map((r, i) => {
    const th = (i / K) * TAU - Math.PI / 2
    return [CENTRE + r * Math.cos(th), CENTRE + r * Math.sin(th)] as const
  })
  const f = (v: number) => v.toFixed(1)
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < K; i++) {
    const p0 = pts[(i - 1 + K) % K], p1 = pts[i], p2 = pts[(i + 1) % K], p3 = pts[(i + 2) % K]
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + 'Z'
}

export function starLayout(clusters: LayoutClusterIn[], nodeEdges: MapEdge[]): StarLayout {
  const n = clusters.length || 1
  const out: LayoutCluster[] = clusters.map((c, i) => {
    const order = learningOrder(c.nodes, nodeEdges)
    const m = order.length
    const radius = m <= 4 ? 24 : 31
    const pos = new Map<string, LayoutNode>()
    const nodes = order.map((code, j) => {
      const a = -Math.PI / 2 + (j / Math.max(m, 1)) * TAU
      const p = { code, x: Math.round(radius * Math.cos(a) * 10) / 10, y: Math.round(radius * Math.sin(a) * 10) / 10 }
      pos.set(code, p)
      return p
    })
    const edges = nodeEdges
      .filter(e => pos.has(e.from_code) && pos.has(e.to_code))
      .map(e => ({ from: e.from_code, to: e.to_code, soft: e.kind === 'soft' }))
    return {
      code: c.code,
      territory: territoryOf(c.state),
      ang: (i / n) * TAU - Math.PI / 2, // the "ideal" angle for now
      x: CENTRE,
      y: CENTRE,
      radius,
      nodes,
      edges,
    }
  })

  // Spread each ring evenly, rotated to keep clusters near their ideal angle.
  for (const t of ['k', 'd', 'x'] as const) {
    const ring = out.filter(c => c.territory === t).sort((a, b) => a.ang - b.ang)
    const m = ring.length
    if (!m) continue
    let sx = 0, sy = 0
    ring.forEach((c, j) => {
      const d = c.ang - (j / m) * TAU
      sx += Math.cos(d)
      sy += Math.sin(d)
    })
    const off = Math.atan2(sy, sx)
    ring.forEach((c, j) => {
      c.ang = off + (j / m) * TAU
      const r = RINGS[t] + (t === 'x' && m > 8 && j % 2 ? -30 : 0)
      // Rounded: the same string on the server and in the browser (hydration).
      c.x = Math.round((CENTRE + r * Math.cos(c.ang)) * 10) / 10
      c.y = Math.round((CENTRE + r * Math.sin(c.ang)) * 10) / 10
    })
  }

  const known = out.filter(c => c.territory === 'k')
  const seen = out.filter(c => c.territory !== 'x')
  const top = known.reduce((a, c) => (c.y < a ? c.y : a), Infinity)
  return {
    clusters: out,
    front: known.length ? blob(known, 62, 0.5, 120) : '',
    outer: seen.length ? blob(seen, 70, 0.45, 240) : '',
    frontLabelY: Math.min(CENTRE - 140, top - 70),
  }
}
