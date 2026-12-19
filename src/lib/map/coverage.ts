// Map coverage by lessons (plan К5: a lesson for every map node). Pure, tested.
// A node is covered when some lesson's Map codes name the node itself
// (`G12.1`) or its whole cluster (`G12`).

export const COVERAGE_LEVELS = ['A1', 'A2', 'B1', 'B1+', 'B2', 'C1', 'C2'] as const

export type CoverageNode = { code: string; cluster_code: string; level: string; can_do: string }
export type CoverageLesson = { id: string; title: string; level: string | null; map_codes: string[] | null }

export type NodeCoverage = CoverageNode & {
  /** Lessons naming this node, then those naming its cluster. */
  lessons: { id: string; title: string; via: 'node' | 'cluster' }[]
}

export type LevelCoverage = { level: string; total: number; covered: number }

export type Coverage = {
  levels: LevelCoverage[]
  total: number
  covered: number
  nodes: NodeCoverage[]
  /** Nodes no lesson covers, in map order. */
  missing: NodeCoverage[]
  lessonsWithoutCodes: CoverageLesson[]
}

export function computeCoverage(nodes: CoverageNode[], lessons: CoverageLesson[]): Coverage {
  const byNode = new Map<string, { id: string; title: string }[]>()
  const byCluster = new Map<string, { id: string; title: string }[]>()
  const lessonsWithoutCodes: CoverageLesson[] = []
  for (const l of lessons) {
    const codes = l.map_codes ?? []
    if (!codes.length) { lessonsWithoutCodes.push(l); continue }
    for (const c of new Set(codes)) {
      const target = c.includes('.') ? byNode : byCluster
      const list = target.get(c) ?? []
      list.push({ id: l.id, title: l.title })
      target.set(c, list)
    }
  }

  const out: NodeCoverage[] = nodes.map(n => ({
    ...n,
    lessons: [
      ...(byNode.get(n.code) ?? []).map(l => ({ ...l, via: 'node' as const })),
      ...(byCluster.get(n.cluster_code) ?? []).map(l => ({ ...l, via: 'cluster' as const })),
    ],
  }))

  const levelMap = new Map<string, LevelCoverage>()
  for (const n of out) {
    const lv = levelMap.get(n.level) ?? { level: n.level, total: 0, covered: 0 }
    lv.total++
    if (n.lessons.length) lv.covered++
    levelMap.set(n.level, lv)
  }
  const rank = (l: string) => {
    const i = (COVERAGE_LEVELS as readonly string[]).indexOf(l)
    return i < 0 ? COVERAGE_LEVELS.length : i
  }
  const levels = [...levelMap.values()].sort((a, b) => rank(a.level) - rank(b.level))

  lessonsWithoutCodes.sort((a, b) => a.title.localeCompare(b.title))
  const missing = out.filter(n => !n.lessons.length)
  return {
    levels,
    total: out.length,
    covered: out.length - missing.length,
    nodes: out,
    missing,
    lessonsWithoutCodes,
  }
}

/** Import / API warning for an admin saving a lesson with no map codes. */
export const NO_MAP_CODES_WARNING =
  'This lesson has no map codes: add "map_codes" (e.g. ["G11", "G11.3"]) so it counts on the map (see docs/lesson-codes.md).'
