import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'
import { blocksWithItems, nextItem, type MapData } from '@/lib/map/engine'
import { loadMapData, loadSettings, sessionResponses } from '@/lib/map/server'
import { nextTopicItem, topicCheckQueue } from '@/lib/map/topic-check'
import { SELF_TEST_CONTENT_MECHANICS } from './grading'
import { matchToken } from './match-token'
import { toSelfTestActivity, type SelfTestActivity, type SelfTestText } from './safe-items'

// Adaptive self-paced test (docs/karta/adaptive.md). A lesson is adaptive when
// its items carry codes from map_items (the «My English Map» lesson): the server
// then serves one item at a time, chosen by the map engine from the answers so
// far. Nothing here reaches the browser except the item itself (answers
// stripped by toSelfTestActivity) and the block number.

type Admin = ReturnType<typeof createAdminClient>
type RawItem = { id: string; position: number; data: Record<string, unknown>; item_code: string | null }
type Act = { mechanic_id: string; position: number; content_sets: { content_items: RawItem[] } | null }

export type AdaptiveStep =
  | { kind: 'step'; activity: SelfTestActivity; context: SelfTestText[] | null; part: number; parts: number }
  | { kind: 'done' }

export interface AdaptiveLesson {
  map: MapData
  /** The intro screen: the first activity, when it is a text. */
  intro: SelfTestText[] | null
  activities: Act[]
}

const FILLER_PAIRS = 2

async function lessonActivities(admin: Admin, lessonId: string): Promise<Act[]> {
  const { data } = await admin
    .from('lessons')
    .select('lesson_activities(mechanic_id, position, content_sets(content_items(id, position, data, item_code)))')
    .eq('id', lessonId)
    .single()
  return ((data?.lesson_activities ?? []) as unknown as Act[]).sort((a, b) => a.position - b.position)
}

function texts(act: Act): SelfTestText[] {
  const a = toSelfTestActivity(act.mechanic_id, act.content_sets?.content_items ?? [], () => '')
  return a.kind === 'content' ? a.texts : []
}

/** The lesson as an adaptive test, or null for an ordinary (linear) test. */
export async function loadAdaptiveLesson(admin: Admin, lessonId: string): Promise<AdaptiveLesson | null> {
  const map = await loadMapData(admin)
  if (!map) return null
  const activities = await lessonActivities(admin, lessonId)
  const codes = new Set(activities.flatMap(a => (a.content_sets?.content_items ?? []).map(i => i.item_code).filter(Boolean)))
  // Only items that exist in this lesson can be asked.
  const items = map.items.filter(i => codes.has(i.item_code))
  if (items.length === 0) return null
  const first = activities[0]
  const intro = first && SELF_TEST_CONTENT_MECHANICS.has(first.mechanic_id) ? texts(first) : null
  return { map: { ...map, items }, intro: intro && intro.length > 0 ? intro : null, activities }
}

/** What the student sees next in this session. */
export async function adaptiveStep(admin: Admin, sessionId: string, lesson: AdaptiveLesson): Promise<AdaptiveStep> {
  const [responses, settings, { data: session }] = await Promise.all([
    sessionResponses(admin, sessionId, lesson.map),
    loadSettings(admin),
    admin.from('sessions').select('student_id, focus_cluster').eq('id', sessionId).maybeSingle(),
  ])
  // «Перевірити» (125): one topic, items the student never answered elsewhere.
  const focus = (session?.focus_cluster as string | null | undefined) ?? null
  let next: ReturnType<typeof nextItem> | ReturnType<typeof nextTopicItem>
  let parts = 0
  if (focus) {
    const { data: before } = await admin.from('item_responses').select('item_code')
      .eq('student_id', session!.student_id as string).neq('session_id', sessionId).not('item_code', 'is', null).limit(5000)
    const queue = topicCheckQueue(lesson.map.items, focus, new Set((before ?? []).map(r => r.item_code as string)))
    next = nextTopicItem(queue, responses)
    parts = queue.length
  } else {
    next = nextItem(lesson.map, responses, settings)
    parts = blocksWithItems(lesson.map).length
  }
  if (next.done) return { kind: 'done' }

  const actIndex = lesson.activities.findIndex(a => (a.content_sets?.content_items ?? []).some(i => i.item_code === next.itemCode))
  const act = lesson.activities[actIndex]
  const all = (act?.content_sets?.content_items ?? []).sort((a, b) => a.position - b.position)
  const targets = all.filter(i => i.item_code === next.itemCode)
  if (!act || targets.length === 0) return { kind: 'done' }

  // Speed Match: the target pair among a couple of untagged extra pairs;
  // only the tagged pair counts for the map.
  const known = new Set(lesson.map.items.map(i => i.item_code))
  const shown = act.mechanic_id === 'speed_match'
    ? [...targets, ...all.filter(i => !i.item_code || !known.has(i.item_code)).slice(0, FILLER_PAIRS)]
    : targets

  // A reading text before this activity (not the intro) stays above it.
  let context: SelfTestText[] | null = null
  for (let j = actIndex - 1; j >= 1; j--) {
    if (SELF_TEST_CONTENT_MECHANICS.has(lesson.activities[j].mechanic_id)) {
      const t = texts(lesson.activities[j])
      context = t.length > 0 ? t : null
      break
    }
  }

  return {
    kind: 'step',
    activity: toSelfTestActivity(act.mechanic_id, shown, itemId => matchToken(sessionId, itemId)),
    context,
    part: next.part,
    parts,
  }
}
