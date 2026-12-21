'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import type { MapState } from '@/lib/map/engine'
import { tutorChanges } from '@/lib/map/lesson'

// Stage 3a (owner, 2026-12-21): the tutor marks single skills after a lesson
// (four states, any topic: grammar, vocabulary, speaking F1–F11, writing W1–W2).
// Each marked skill and each topic it moves → the state tables (firm, not
// provisional) and student_map_history with the previous state and who made it
// (source 'tutor'; the coordinator report's «tutor disagrees» reads it).
// From the lesson history (`sessionId`) the update is also remembered per
// lesson and student (lesson_map_updates, 131) → «✓ updated».

export interface LessonResultInput {
  /** skill (node) code → the state the tutor saw */
  marks: Record<string, string>
  note?: string
  /** The live lesson this update follows (from /tutor/history/<session>). */
  sessionId?: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function saveLessonResult(studentId: string, input: LessonResultInput): Promise<{ error?: string; saved?: number }> {
  const me = await getCurrentProfile()
  if (!me || !(await canTeachStudent(me, studentId))) return { error: 'Not allowed.' }
  const admin = createAdminClient()

  const { data: student } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (student?.role !== 'student') return { error: 'Not a student.' }

  const sessionId = input.sessionId
  if (sessionId) {
    if (!UUID_RE.test(sessionId)) return { error: 'Not allowed.' }
    // The lesson must be one this person hosted, with this student in it.
    const { count } = await admin.from('live_lesson_results').select('id', { count: 'exact', head: true })
      .eq('session_id', sessionId).eq('host_id', me.user.id).eq('student_id', studentId)
    if (!count) return { error: 'Not allowed.' }
  }

  const codes = Object.keys(input.marks ?? {}).slice(0, 300)
  let saved = 0
  if (codes.length) {
    const r = await applyMarks(admin, me.user.id, studentId, codes, input)
    if (r.error) return r
    saved = r.saved ?? 0
  }

  if (sessionId) {
    const { error } = await admin.from('lesson_map_updates').upsert(
      { session_id: sessionId, student_id: studentId, updated_by: me.user.id, changes: saved, updated_at: new Date().toISOString() },
      { onConflict: 'session_id,student_id' },
    )
    if (error) console.error('[saveLessonResult] lesson_map_updates:', error.message)
    revalidatePath(`/tutor/history/${sessionId}`)
  }

  revalidatePath(`/tutor/students/${studentId}`)
  revalidatePath(`/school/students/${studentId}`)
  revalidatePath('/school/report')
  return { saved }
}

async function applyMarks(
  admin: ReturnType<typeof createAdminClient>, by: string, studentId: string, codes: string[], input: LessonResultInput,
): Promise<{ error?: string; saved?: number }> {
  const [nd, ns, cs] = await Promise.all([
    admin.from('map_nodes').select('code, cluster_code'),
    admin.from('student_node_states').select('node_code, state').eq('student_id', studentId),
    admin.from('student_cluster_states').select('cluster_code, state').eq('student_id', studentId),
  ])
  if (nd.error || ns.error || cs.error) return { error: 'Map tables not available.' }

  const clusterOf = new Map((nd.data ?? []).map(n => [n.code, n.cluster_code as string]))
  const nodesOf = new Map<string, string[]>()
  for (const n of nd.data ?? []) nodesOf.set(n.cluster_code, [...(nodesOf.get(n.cluster_code) ?? []), n.code])
  const marks = Object.fromEntries(codes.map(c => [c, input.marks[c] as MapState]))
  const changes = tutorChanges(
    marks,
    { nodesOf, clusterOf },
    new Map((ns.data ?? []).map(r => [r.node_code, r.state as MapState])),
    new Map((cs.data ?? []).map(r => [r.cluster_code, r.state as MapState])),
  )
  if (changes.length === 0) return { saved: 0 }

  const now = new Date().toISOString()
  const note = (input.note ?? '').trim().slice(0, 1000) || null
  const nodes = changes.filter(c => c.scope === 'node')
  const clusters = changes.filter(c => c.scope === 'cluster')

  if (nodes.length) {
    const { error } = await admin.from('student_node_states').upsert(
      nodes.map(c => ({ student_id: studentId, node_code: c.code, state: c.state, basis: 'item', source: 'tutor', session_id: null, updated_at: now })),
      { onConflict: 'student_id,node_code' },
    )
    if (error) { console.error('[saveLessonResult] nodes:', error.message); return { error: 'Could not save.' } }
  }
  if (clusters.length) {
    const { error } = await admin.from('student_cluster_states').upsert(
      clusters.map(c => ({
        student_id: studentId, cluster_code: c.code, state: c.state, provisional: false, contradiction: false,
        source: 'tutor', session_id: null, updated_at: now,
      })),
      { onConflict: 'student_id,cluster_code' },
    )
    if (error) { console.error('[saveLessonResult] clusters:', error.message); return { error: 'Could not save.' } }
  }

  const { error: hErr } = await admin.from('student_map_history').insert(
    changes.map(c => ({
      student_id: studentId, scope: c.scope, code: c.code, state: c.state, prev_state: c.prev,
      provisional: false, contradiction: false, source: 'tutor', session_id: null, changed_by: by, note,
    })),
  )
  if (hErr) console.error('[saveLessonResult] history:', hErr.message)
  return { saved: nodes.length }
}
