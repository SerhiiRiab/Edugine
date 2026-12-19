'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentProfile } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { canTeachStudent } from '@/lib/tutor/access'
import { isWishStatus } from '@/lib/wishes/types'
import { wishModeFor } from '@/lib/wishes/server'

// Learning wishes (121). Writes with the service role, after the checks here.

/**
 * A student asks to work on a map topic (from the star map's panel), or on
 * one recommended lesson of it (the lesson sheet, 122).
 */
export async function addLearningWish(clusterCode: string, lessonId?: string | null): Promise<{ error?: string }> {
  const me = await getCurrentProfile()
  if (!me || me.role !== 'student') return { error: 'Увійдіть як студент.' }
  const code = String(clusterCode ?? '').trim()
  const admin = createAdminClient()
  const { data: cluster } = await admin.from('map_clusters').select('code').eq('code', code).maybeSingle()
  if (!cluster) return { error: 'Такої теми немає на карті.' }

  let lesson: string | null = null
  if (lessonId) {
    // Only a school lesson with a code of this topic (what the panel offers).
    const { data: l } = await admin.from('lessons').select('id, map_codes, self_serve, is_copy').eq('id', String(lessonId)).maybeSingle()
    const codes = (l?.map_codes ?? []) as string[]
    if (!l || l.self_serve || l.is_copy || !codes.some(c => c === code || c.startsWith(`${code}.`))) {
      return { error: 'Цей урок не з цієї теми.' }
    }
    lesson = l.id
  }

  const source = await wishModeFor(me.user.id)
  const { error } = await admin.from('learning_wishes').insert({ student_id: me.user.id, cluster_code: code, source, lesson_id: lesson })
  if (error && error.code !== '23505') {
    console.error('[addLearningWish]', error.code, error.message)
    return { error: 'Не вдалося зберегти. Спробуйте ще раз.' }
  }
  revalidatePath('/student/map')
  return {}
}

/** The tutor / school staff mark a wish planned, done or dismissed. */
export async function setWishStatus(wishId: string, status: string): Promise<{ error?: string }> {
  const me = await getCurrentProfile()
  if (!me) return { error: 'Sign in again.' }
  if (!isWishStatus(status)) return { error: 'Unknown status.' }
  const admin = createAdminClient()
  const { data: wish } = await admin.from('learning_wishes').select('id, student_id').eq('id', wishId).maybeSingle()
  if (!wish || !(await canTeachStudent(me, wish.student_id))) return { error: 'Not found.' }
  const { error } = await admin.from('learning_wishes')
    .update({ status, handled_by: me.user.id, updated_at: new Date().toISOString() })
    .eq('id', wishId)
  if (error) {
    // Reopening a topic that already has another open wish.
    if (error.code === '23505') return { error: 'This topic already has an open wish.' }
    console.error('[setWishStatus]', error.code, error.message)
    return { error: 'Could not save. Try again.' }
  }
  revalidatePath(`/tutor/students/${wish.student_id}`)
  revalidatePath(`/school/students/${wish.student_id}`)
  return {}
}
