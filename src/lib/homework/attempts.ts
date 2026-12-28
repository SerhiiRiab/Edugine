// Homework attempts (156, owner 2026-12-28). Pure rules, tested.
// A finished homework can be done again — all of it or only the activities
// with mistakes. The first attempt stays the result; a later one moves the
// map only when it is done on another Kyiv day than the one the answers
// were shown on (the day before is fine: what is still known a day later
// is learnt, a retake straight after reading the answers is memory).

import { kyivDay } from '@/lib/map/practice'

/** Does a retake finished now count for the map? `answersShownAt` = when the previous attempt was finished. */
export function retakeCounts(answersShownAt: string | null, nowIso: string): boolean {
  if (!answersShownAt) return true
  return kyivDay(answersShownAt) !== kyivDay(nowIso)
}

/** Positions of the activities with at least one item not right. */
export function mistakeActivities(activities: { position: number; items: { ok: boolean | null }[] }[]): number[] {
  return activities.filter(a => a.items.some(i => i.ok !== true)).map(a => a.position)
}

export type AttemptKind = 'items' | 'content' | 'skip'

/**
 * The activities a retake shows: the chosen ones (null = all), plus the
 * reading / video text each of them hangs on (the nearest text before it),
 * so its questions still make sense.
 */
export function retakePositions(kinds: { position: number; kind: AttemptKind }[], chosen: number[] | null): Set<number> {
  const sorted = [...kinds].sort((a, b) => a.position - b.position)
  if (chosen === null) return new Set(sorted.map(k => k.position))
  const want = new Set(chosen)
  const out = new Set<number>()
  let text: number | null = null
  for (const k of sorted) {
    if (k.kind === 'content') { text = k.position; continue }
    if (want.has(k.position)) {
      out.add(k.position)
      if (text !== null) out.add(text)
    }
  }
  return out
}

/** The retake settings kept in the session's config. */
export interface RetakeConfig {
  /** Activity positions asked; null = all. */
  activities: number[] | null
  /** When the previous attempt was finished (its answers were shown). */
  after: string | null
  /** Set on finish: did this attempt count for the map? */
  counted?: boolean
}

export function readRetake(config: unknown): RetakeConfig | null {
  const r = (config as { retake?: unknown } | null)?.retake as Partial<RetakeConfig> | undefined
  if (!r || typeof r !== 'object') return null
  const acts = Array.isArray(r.activities) ? r.activities.filter((n): n is number => Number.isInteger(n) && n >= 0) : null
  return { activities: acts, after: typeof r.after === 'string' ? r.after : null, counted: typeof r.counted === 'boolean' ? r.counted : undefined }
}

/** «Спроба 2», with what it was. */
export function attemptLabel(attempt: number, retake: RetakeConfig | null): string {
  if (attempt <= 1) return 'Спроба 1'
  return retake?.activities ? `Спроба ${attempt} · вправи з помилками` : `Спроба ${attempt}`
}
