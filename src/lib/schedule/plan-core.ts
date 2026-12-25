// Schedule stage 2 (147): the program's next lesson. Pure.

export interface ResultHit { sessionId: string; lessonId: string; studentId: string; at?: string; hostId?: string | null }

/**
 * Program lessons that happened for this group / student: a session of the
 * lesson where at least half of the current members (at least one) have a
 * result. A lesson that didn't happen stays next (owner).
 */
export function doneLessons(hits: ResultHit[], memberIds: string[]): Set<string> {
  const members = new Set(memberIds)
  const need = Math.max(1, Math.ceil(members.size / 2))
  const bySession = new Map<string, { lessonId: string; people: Set<string> }>()
  for (const h of hits) {
    if (!members.has(h.studentId)) continue
    const s = bySession.get(h.sessionId) ?? { lessonId: h.lessonId, people: new Set<string>() }
    s.people.add(h.studentId)
    bySession.set(h.sessionId, s)
  }
  const done = new Set<string>()
  for (const s of bySession.values()) if (s.people.size >= need) done.add(s.lessonId)
  return done
}

/** The latest lesson that happened for them (same rule as doneLessons), or null. */
export function lastLesson(hits: ResultHit[], memberIds: string[]): { sessionId: string; lessonId: string; at: string; hostId: string | null } | null {
  const members = new Set(memberIds)
  const need = Math.max(1, Math.ceil(members.size / 2))
  const bySession = new Map<string, { lessonId: string; at: string; hostId: string | null; people: Set<string> }>()
  for (const h of hits) {
    if (!members.has(h.studentId)) continue
    const s = bySession.get(h.sessionId) ?? { lessonId: h.lessonId, at: h.at ?? '', hostId: h.hostId ?? null, people: new Set<string>() }
    if ((h.at ?? '') < s.at || !s.at) s.at = h.at ?? s.at
    s.people.add(h.studentId)
    bySession.set(h.sessionId, s)
  }
  let best: { sessionId: string; lessonId: string; at: string; hostId: string | null } | null = null
  for (const [sessionId, s] of bySession) {
    if (s.people.size < need) continue
    if (!best || s.at > best.at) best = { sessionId, lessonId: s.lessonId, at: s.at, hostId: s.hostId }
  }
  return best
}

export interface ProgramStep {
  /** The next lesson: first in program order neither done nor skipped; null = finished. */
  nextId: string | null
  /** Its number in the program (1-based). */
  position: number
  total: number
  done: number
  skipped: number
}

export function programStep(order: string[], done: Set<string>, skipped: Set<string>): ProgramStep {
  const idx = order.findIndex(id => !done.has(id) && !skipped.has(id))
  return {
    nextId: idx === -1 ? null : order[idx],
    position: idx === -1 ? order.length : idx + 1,
    total: order.length,
    done: order.filter(id => done.has(id)).length,
    skipped: order.filter(id => skipped.has(id) && !done.has(id)).length,
  }
}

/** Program lessons in order: modules by position, each by order_index, then lessons in no module. */
export function programOrder(
  modules: { id: string; position: number }[],
  lessons: { lessonId: string; moduleId: string | null; orderIndex: number }[],
): string[] {
  const pos = new Map(modules.map(m => [m.id, m.position]))
  const key = (l: { moduleId: string | null }) => (l.moduleId && pos.has(l.moduleId) ? pos.get(l.moduleId)! : Number.MAX_SAFE_INTEGER)
  return [...lessons].sort((a, b) => key(a) - key(b) || a.orderIndex - b.orderIndex).map(l => l.lessonId)
}

/** Does a lesson's map code belong to this topic? (`G11` or `G11.3` for G11) */
export const codeInTopic = (code: string, topic: string) => code === topic || code.startsWith(`${topic}.`)

/** Up to `max` lessons coded with this topic, not in `exclude`; more matching codes first, then title. */
export function lessonsForTopic(topic: string, lessons: { id: string; title: string; mapCodes: string[] }[], exclude: Set<string>, max = 2): { id: string; title: string }[] {
  return lessons
    .filter(l => !exclude.has(l.id))
    .map(l => ({ l, n: l.mapCodes.filter(c => codeInTopic(c, topic)).length }))
    .filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n || a.l.title.localeCompare(b.l.title))
    .slice(0, max)
    .map(x => ({ id: x.l.id, title: x.l.title }))
}

/** The topics most members are working on (border / fading), most members first; at most `max`. */
export function weakTopics(states: { studentId: string; cluster: string; state: string }[], max = 2): { cluster: string; students: number }[] {
  const count = new Map<string, Set<string>>()
  for (const s of states) {
    if (s.state !== 'border' && s.state !== 'fading') continue
    count.set(s.cluster, (count.get(s.cluster) ?? new Set()).add(s.studentId))
  }
  return [...count].map(([cluster, people]) => ({ cluster, students: people.size }))
    .sort((a, b) => b.students - a.students || a.cluster.localeCompare(b.cluster))
    .slice(0, max)
}
