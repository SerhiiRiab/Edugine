// «Перевірити» on the star map (125): a mini-test on one topic from set D
// (the «My English Map: Topic Check» lesson). Pure, tested.

import { combineOutcomes, type ClusterResult, type MapItem, type MapState, type Outcome, type Responses } from './engine'

/** At most this many items in one topic check. */
export const TOPIC_CHECK_MAX = 5

/** Map states (as the star map shows them) where the button is offered. */
export function canOfferTopicCheck(state: string, provisional: boolean): boolean {
  return state === 'fog' || state === 'border' || (state === 'knows' && provisional)
}

/**
 * The items of one topic check, in the order asked: the topic's items in the
 * Topic Check lesson that the student never answered in another session —
 * production first, then recognition, each by position; at most
 * TOPIC_CHECK_MAX. Stable during the session (this session's answers don't
 * change it), so the progress bar doesn't jump.
 */
export function topicCheckQueue(items: MapItem[], cluster: string, answeredElsewhere: Set<string>): MapItem[] {
  const own = items
    .filter(i => i.cluster_code === cluster && i.active !== false && !answeredElsewhere.has(i.item_code))
    .sort((a, b) => (a.kind === b.kind ? a.position - b.position : a.kind === 'production' ? -1 : 1))
  return own.slice(0, TOPIC_CHECK_MAX)
}

/** The next item of the queue not yet answered in this session. */
export function nextTopicItem(queue: MapItem[], session: Responses):
  | { done: false; itemCode: string; part: number; parts: number }
  | { done: true } {
  const i = queue.findIndex(q => !session.has(q.item_code))
  return i === -1 ? { done: true } : { done: false, itemCode: queue[i].item_code, part: i + 1, parts: queue.length }
}

/** How many set D items of each topic the student can still be asked. */
export function remainingByCluster(items: MapItem[], answered: Set<string>): Record<string, number> {
  const out: Record<string, number> = {}
  for (const i of items) {
    if (i.active === false || answered.has(i.item_code)) continue
    out[i.cluster_code] = (out[i.cluster_code] ?? 0) + 1
  }
  return out
}

/**
 * Every answer of the student (all sessions, oldest first) → one outcome per
 * item code: the latest session that answered it wins; several rows of one
 * code in one session (A30's two statements) are combined.
 */
export function latestResponses(rows: Array<{ session_id: string; item_code: string | null; auto_correct: Outcome | undefined }>, known: Set<string>): Responses {
  const bySession = new Map<string, Map<string, Outcome[]>>()
  const order: string[] = []
  for (const r of rows) {
    if (!r.item_code || !known.has(r.item_code)) continue
    if (!bySession.has(r.session_id)) { bySession.set(r.session_id, new Map()); order.push(r.session_id) }
    const m = bySession.get(r.session_id)!
    m.set(r.item_code, [...(m.get(r.item_code) ?? []), r.auto_correct ?? null])
  }
  const out: Responses = new Map()
  for (const s of order) for (const [code, outs] of bySession.get(s)!) out.set(code, combineOutcomes(outs))
  return out
}

/**
 * The «previous» states a topic check compares with: a topic that was only
 * «схоже, знаєте» (knows, provisional) wasn't really known, so a mistake now
 * makes it «Ростете», not «Забувається».
 */
export function topicCheckPrevious(rows: Array<{ cluster_code: string; state: string; provisional?: boolean | null }>): Record<string, MapState> {
  return Object.fromEntries(rows.filter(r => !(r.state === 'knows' && r.provisional)).map(r => [r.cluster_code, r.state as MapState]))
}

/**
 * The topic's state after a check: a wrong answer is «Ростете» even when the
 * topic's base isn't closed (the main test leaves that as fog: «too early to
 * judge»), since the student has just checked this very topic.
 */
export function topicCheckResult(result: ClusterResult, outcomes: Outcome[]): ClusterResult {
  if (result.state === 'fog' && outcomes.some(o => o === false)) {
    return { ...result, state: 'border', untested: false }
  }
  return result
}
