'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import type { MapEdge, MapState } from '@/lib/map/engine'
import { SPEAKING_CLUSTERS, SPEAKING_MARKS, suggestLessonChanges, type SpeakingMark } from '@/lib/map/lesson'

// Stage 6: a tutor records a (trial) lesson on the student's map.
//  - speaking F1–F5 marks → those clusters (source 'lesson')
//  - the changes the marks imply for the test clusters (lesson.ts), the ones
//    the tutor kept ticked → source 'lesson'
//  - manual corrections of any cluster → source 'tutor'
// Every change goes to student_map_history with the previous state and who
// made it: that's the coordinator report's «tutor disagrees».

const STATES: MapState[] = ['knows', 'passive', 'border', 'fog', 'fading']

export interface LessonResultInput {
  speaking: Partial<Record<string, SpeakingMark | null>>
  /** codes of suggested changes the tutor kept */
  apply: string[]
  /** manual corrections: cluster code → state */
  overrides: Record<string, string>
  note?: string
}

export async function saveLessonResult(studentId: string, input: LessonResultInput): Promise<{ error?: string; saved?: number }> {
  const me = await getCurrentProfile()
  if (!me || !(await canTeachStudent(me, studentId))) return { error: 'Not allowed.' }
  const admin = createAdminClient()

  const { data: student } = await admin.from('profiles').select('role').eq('id', studentId).maybeSingle()
  if (student?.role !== 'student') return { error: 'Not a student.' }

  const [cl, ed, cs] = await Promise.all([
    admin.from('map_clusters').select('code'),
    admin.from('map_cluster_edges').select('from_code, to_code, kind'),
    admin.from('student_cluster_states').select('cluster_code, state').eq('student_id', studentId),
  ])
  if (cl.error || ed.error || cs.error) return { error: 'Map tables not available.' }
  const known = new Set((cl.data ?? []).map(c => c.code))
  const current: Record<string, MapState> = Object.fromEntries((cs.data ?? []).map(r => [r.cluster_code, r.state as MapState]))

  const speaking: Partial<Record<string, SpeakingMark>> = {}
  for (const f of SPEAKING_CLUSTERS) {
    const m = input.speaking?.[f]
    if (m && SPEAKING_MARKS.includes(m)) speaking[f] = m
  }

  // Recomputed here: only changes the rule really implies can be applied.
  const suggested = suggestLessonChanges((ed.data ?? []) as MapEdge[], current, speaking)
  const apply = new Set(input.apply ?? [])

  const writes = new Map<string, { state: MapState; source: 'lesson' | 'tutor' }>()
  for (const [f, mark] of Object.entries(speaking)) if (mark) writes.set(f, { state: mark, source: 'lesson' })
  for (const s of suggested) if (apply.has(s.code)) writes.set(s.code, { state: s.to, source: 'lesson' })
  for (const [code, state] of Object.entries(input.overrides ?? {})) {
    if (!known.has(code) || !STATES.includes(state as MapState)) continue
    writes.set(code, { state: state as MapState, source: 'tutor' })
  }

  // Speaking marks are always recorded (even fog → fog: now it was checked);
  // anything else only when it changes.
  const changes = [...writes.entries()].filter(([code, w]) => code in speaking || current[code] !== w.state)
  if (changes.length === 0) return { saved: 0 }

  const now = new Date().toISOString()
  const note = (input.note ?? '').trim().slice(0, 1000) || null

  const { error: upErr } = await admin.from('student_cluster_states').upsert(
    changes.map(([code, w]) => ({
      student_id: studentId, cluster_code: code, state: w.state, provisional: false, contradiction: false,
      source: w.source, session_id: null, updated_at: now,
    })),
    { onConflict: 'student_id,cluster_code' },
  )
  if (upErr) {
    console.error('[saveLessonResult] states:', upErr.message)
    return { error: 'Could not save.' }
  }

  // Speaking clusters: their "can do" nodes take the mark too.
  const fCodes = Object.keys(speaking)
  if (fCodes.length) {
    const { data: nodes } = await admin.from('map_nodes').select('code, cluster_code').in('cluster_code', fCodes)
    if (nodes?.length) {
      const { error } = await admin.from('student_node_states').upsert(
        nodes.map(n => ({
          student_id: studentId, node_code: n.code, state: speaking[n.cluster_code]!, basis: 'item',
          source: 'lesson', session_id: null, updated_at: now,
        })),
        { onConflict: 'student_id,node_code' },
      )
      if (error) console.error('[saveLessonResult] nodes:', error.message)
    }
  }

  const { error: hErr } = await admin.from('student_map_history').insert(
    changes.map(([code, w]) => ({
      student_id: studentId, scope: 'cluster', code, state: w.state, prev_state: current[code] ?? null,
      provisional: false, contradiction: false, source: w.source, session_id: null, changed_by: me.user.id, note,
    })),
  )
  if (hErr) console.error('[saveLessonResult] history:', hErr.message)

  revalidatePath(`/tutor/students/${studentId}`)
  revalidatePath(`/school/students/${studentId}`)
  revalidatePath('/school/report')
  return { saved: changes.length }
}
