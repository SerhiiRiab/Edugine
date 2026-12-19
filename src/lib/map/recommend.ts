// Lessons recommended for a map topic (the star map's side panel). Pure, tested.
// Matched by the lessons' Map codes; the codes themselves never leave the
// server (103): the browser gets only lesson cards per cluster.

export const RECOMMEND_MAX = 3

const LEVEL_RANK: Record<string, number> = { A1: 0, A2: 1, B1: 2, 'B1+': 2.5, B2: 3, C1: 4, C2: 5 }

export type RecLesson = {
  id: string
  title: string
  level: string | null
  cover_image_url: string | null
  /** Public lesson page (/lessons/<slug>), only for public lessons. */
  slug: string | null
  map_codes: string[] | null
}

export type RecNode = { code: string; level: string; state: string }
export type RecCluster = { code: string; level: string; nodes: RecNode[] }

/** What the browser gets: no map codes. */
export type LessonCard = {
  id: string
  title: string
  level: string | null
  cover: string | null
  href: string | null
  /** How many of the topic's skills still to learn this lesson trains. */
  trains: number
}

/**
 * Up to RECOMMEND_MAX lessons for one topic: lessons naming one of its skills
 * the student doesn't know yet come first (more such skills = higher), then
 * lessons naming the whole topic, then those naming a known skill (review).
 * Ties: lesson level closest to the topic's level, then title.
 */
export function recommendForCluster(cluster: RecCluster, lessons: RecLesson[], max = RECOMMEND_MAX): LessonCard[] {
  const nodeState = new Map(cluster.nodes.map(n => [n.code, n.state]))
  const topicRank = LEVEL_RANK[cluster.level] ?? 2
  const scored: { l: RecLesson; score: number; trains: number; dist: number }[] = []
  for (const l of lessons) {
    const codes = new Set(l.map_codes ?? [])
    let toLearn = 0, known = 0
    for (const c of codes) {
      const st = nodeState.get(c)
      if (st === undefined) continue
      if (st === 'knows') known++
      else toLearn++
    }
    const wholeTopic = codes.has(cluster.code)
    if (!toLearn && !known && !wholeTopic) continue
    const score = toLearn * 10 + (wholeTopic ? 5 : 0) + known
    const trains = wholeTopic ? cluster.nodes.filter(n => n.state !== 'knows').length : toLearn
    const dist = Math.abs((LEVEL_RANK[l.level ?? ''] ?? topicRank) - topicRank)
    scored.push({ l, score, trains, dist })
  }
  scored.sort((a, b) => b.score - a.score || a.dist - b.dist || a.l.title.localeCompare(b.l.title))
  return scored.slice(0, max).map(({ l, trains }) => ({
    id: l.id,
    title: l.title,
    level: l.level,
    cover: l.cover_image_url,
    href: l.slug ? `/lessons/${l.slug}` : null,
    trains,
  }))
}

export function recommendByCluster(clusters: RecCluster[], lessons: RecLesson[], max = RECOMMEND_MAX): Record<string, LessonCard[]> {
  const out: Record<string, LessonCard[]> = {}
  for (const c of clusters) {
    const list = recommendForCluster(c, lessons, max)
    if (list.length) out[c.code] = list
  }
  return out
}
