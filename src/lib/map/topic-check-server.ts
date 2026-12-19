import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'
import { loadAdaptiveLesson, type AdaptiveLesson } from '@/lib/self-test/adaptive'
import { latestResponses, remainingByCluster } from './topic-check'
import type { MapData } from './engine'
import type { Responses } from './engine'

// Server side of «Перевірити» (125). Service role; callers check the student.

type Admin = ReturnType<typeof createAdminClient>

/** The Topic Check lesson's id (map_settings.topic_check_lesson), or null. */
export async function topicCheckLessonId(admin: Admin): Promise<string | null> {
  const { data } = await admin.from('map_settings').select('value').eq('key', 'topic_check_lesson').maybeSingle()
  return typeof data?.value === 'string' ? data.value : null
}

export async function loadTopicCheckLesson(admin: Admin): Promise<(AdaptiveLesson & { id: string; ownerId: string; firstMechanic: string }) | null> {
  const id = await topicCheckLessonId(admin)
  if (!id) return null
  const [{ data: lesson }, adaptive] = await Promise.all([
    admin.from('lessons').select('id, owner_id').eq('id', id).maybeSingle(),
    loadAdaptiveLesson(admin, id),
  ])
  if (!lesson || !adaptive || adaptive.activities.length === 0) return null
  return { ...adaptive, id, ownerId: lesson.owner_id as string, firstMechanic: adaptive.activities[0].mechanic_id }
}

/** Item codes the student has answered in sessions other than `except`. */
export async function answeredCodes(admin: Admin, studentId: string, except?: string): Promise<Set<string>> {
  let q = admin.from('item_responses').select('item_code').eq('student_id', studentId).not('item_code', 'is', null)
  if (except) q = q.neq('session_id', except)
  const { data } = await q.limit(5000)
  return new Set((data ?? []).map(r => r.item_code as string))
}

/** Per topic, how many set D items the student can still get (no repeats). */
export async function topicCheckRemaining(admin: Admin, studentId: string): Promise<Record<string, number>> {
  const lesson = await loadTopicCheckLesson(admin)
  if (!lesson) return {}
  return remainingByCluster(lesson.map.items, await answeredCodes(admin, studentId))
}

/** Every answer of the student, latest per item, for the whole map. */
export async function allResponses(admin: Admin, studentId: string, map: MapData): Promise<Responses> {
  const { data } = await admin
    .from('item_responses')
    .select('session_id, item_code, auto_correct, answered_at')
    .eq('student_id', studentId)
    .order('answered_at', { ascending: true })
    .limit(5000)
  return latestResponses((data ?? []) as Parameters<typeof latestResponses>[0], new Set(map.items.map(i => i.item_code)))
}
