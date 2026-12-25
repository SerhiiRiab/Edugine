import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// Per-lesson homework (144): a lesson's homework is a lesson of its own with
// lessons.homework_for = that lesson, owned by the same person.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Why this lesson can't get a homework from this owner (null = it can). */
export async function homeworkTargetProblem(ownerId: string, targetId: unknown): Promise<string | null> {
  if (typeof targetId !== 'string' || !UUID_RE.test(targetId)) return '"homework_for" must be a lesson id.'
  const admin = createAdminClient()
  const { data: target } = await admin.from('lessons').select('id, owner_id, self_serve, homework_for').eq('id', targetId).maybeSingle()
  if (!target || target.owner_id !== ownerId) return '"homework_for": lesson not found in this account.'
  if (target.self_serve) return '"homework_for": a student test can’t have homework.'
  if (target.homework_for) return '"homework_for": that lesson is itself a homework.'
  const { data: existing } = await admin.from('lessons').select('id').eq('homework_for', targetId).maybeSingle()
  if (existing) return `"homework_for": that lesson already has a homework (${existing.id}). Edit it with PUT /api/lessons/${existing.id}.`
  return null
}

export interface HomeworkLink {
  /** This lesson's own homework lesson, if any. */
  homework: { id: string; title: string; activities: number } | null
  /** When this lesson is a homework: the lesson it belongs to. */
  parent: { id: string; title: string } | null
}

/** For the lesson editor. null before 144. */
export async function loadHomeworkLink(lessonId: string): Promise<HomeworkLink | null> {
  const admin = createAdminClient()
  const { data: me, error } = await admin.from('lessons').select('homework_for').eq('id', lessonId).maybeSingle()
  if (error || !me) return null
  if (me.homework_for) {
    const { data: p } = await admin.from('lessons').select('id, title').eq('id', me.homework_for).maybeSingle()
    return { homework: null, parent: p ? { id: p.id as string, title: p.title as string } : null }
  }
  const { data: hw } = await admin.from('lessons').select('id, title, lesson_activities(id)').eq('homework_for', lessonId).maybeSingle()
  return {
    homework: hw ? { id: hw.id as string, title: hw.title as string, activities: ((hw.lesson_activities ?? []) as unknown[]).length } : null,
    parent: null,
  }
}
