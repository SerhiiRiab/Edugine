// Lessons recommended for a map topic (the star map's side panel). Pure, tested.
// Matched by the lessons' Map codes; the codes themselves never leave the
// server (103): the browser gets only lesson cards per cluster.

export const RECOMMEND_MAX = 4

const LEVEL_RANK: Record<string, number> = { A1: 0, A2: 1, B1: 2, 'B1+': 2.5, B2: 3, C1: 4, C2: 5 }

export type RecLesson = {
  id: string
  title: string
  level: string | null
  cover_image_url: string | null
  /** Public lesson page (/lessons/<slug>), only for public lessons. */
  slug: string | null
  description?: string | null
  map_codes: string[] | null
}

/** sure = false: «Схоже, знаєте» (a guess, or a known skill of a provisional
 *  topic) — still worth a lesson to confirm, after the skills not known yet. */
export type RecNode = { code: string; level: string; state: string; canDo?: string; sure?: boolean }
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
  /** The lesson's description (≤ 500 chars) for the lesson sheet. */
  description: string | null
  /** «Can do» of this topic's skills the lesson trains, to learn first. */
  skills: string[]
}

/**
 * Up to RECOMMEND_MAX lessons for one topic: lessons naming one of its skills
 * the student doesn't know yet come first (more such skills = higher), then
 * lessons naming the whole topic, then those naming a skill shown «Схоже,
 * знаєте» (to confirm), then those naming a known skill (review).
 * Ties: lesson level closest to the topic's level, then title.
 * The picks are spread over the skills: each next lesson is the one that adds
 * the most skills to learn not yet trained by the lessons picked before it, so
 * three lessons on one skill don't hide a lesson on another (owner, 2026-12-20).
 */
export function recommendForCluster(cluster: RecCluster, lessons: RecLesson[], max = RECOMMEND_MAX): LessonCard[] {
  const nodeState = new Map(cluster.nodes.map(n => [n.code, n.state]))
  const unsure = new Set(cluster.nodes.filter(n => n.state === 'knows' && n.sure === false).map(n => n.code))
  const topicRank = LEVEL_RANK[cluster.level] ?? 2
  const scored: { l: RecLesson; score: number; trains: number; dist: number; skills: string[]; learn: string[]; confirm: string[] }[] = []
  for (const l of lessons) {
    const codes = new Set(l.map_codes ?? [])
    let toLearn = 0, toConfirm = 0, known = 0
    for (const c of codes) {
      const st = nodeState.get(c)
      if (st === undefined) continue
      if (st !== 'knows') toLearn++
      else if (unsure.has(c)) toConfirm++
      else known++
    }
    const wholeTopic = codes.has(cluster.code)
    if (!toLearn && !toConfirm && !known && !wholeTopic) continue
    const score = toLearn * 10 + (wholeTopic ? 5 : 0) + toConfirm * 3 + known
    const trained = wholeTopic ? cluster.nodes : cluster.nodes.filter(n => codes.has(n.code))
    const trains = trained.filter(n => n.state !== 'knows').length
    const skills = [...trained.filter(n => n.state !== 'knows'), ...trained.filter(n => n.state === 'knows')]
      .map(n => n.canDo).filter((x): x is string => !!x)
    const dist = Math.abs((LEVEL_RANK[l.level ?? ''] ?? topicRank) - topicRank)
    const learn = trained.filter(n => n.state !== 'knows').map(n => n.code)
    const confirm = trained.filter(n => unsure.has(n.code)).map(n => n.code)
    scored.push({ l, score, trains, dist, skills, learn, confirm })
  }
  scored.sort((a, b) => b.score - a.score || a.dist - b.dist || a.l.title.localeCompare(b.l.title))
  const picked: typeof scored = []
  const covered = new Set<string>()
  const rest = [...scored]
  while (picked.length < max && rest.length) {
    let best = 0, bestNew = -1
    rest.forEach((r, i) => {
      // A skill not known yet counts more than one to confirm.
      const fresh = r.learn.filter(c => !covered.has(c)).length * 2 + r.confirm.filter(c => !covered.has(c)).length
      if (fresh > bestNew) { best = i; bestNew = fresh }
    })
    const [r] = rest.splice(best, 1)
    r.learn.forEach(c => covered.add(c))
    r.confirm.forEach(c => covered.add(c))
    picked.push(r)
  }
  return picked.map(({ l, trains, skills }) => ({
    id: l.id,
    title: l.title,
    level: l.level,
    cover: l.cover_image_url,
    href: l.slug ? `/lessons/${l.slug}` : null,
    trains,
    description: l.description ? l.description.slice(0, 500) : null,
    skills,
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
