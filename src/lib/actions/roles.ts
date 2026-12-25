'use server'

import { revalidatePath } from 'next/cache'
import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { isRole, canManageSchoolTutors } from '@/lib/auth/roles'
import { getCurrentProfile } from '@/lib/auth/current-profile'

/**
 * Change someone's role. The rules (admin → anyone; coordinator → anyone but
 * an admin, never to admin) are enforced by set_user_role() in the DB
 * (084_roles_and_student_profiles.sql), called as the signed-in user.
 */
export async function setUserRole(targetId: string, role: string): Promise<{ error?: string }> {
  if (!isRole(role)) return { error: 'Unknown role' }
  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase.rpc('set_user_role', { target_id: targetId, new_role: role })
  if (error) {
    if (error.code === '42501') return { error: 'You are not allowed to make this change' }
    return { error: error.message }
  }
  revalidatePath('/school', 'layout')
  revalidatePath('/admin')
  return {}
}

/**
 * Mark a tutor as one of the englobal school's own (113) — admin only
 * (canManageSchoolTutors, checked here and again by set_school_tutor()).
 */
export async function setSchoolTutor(targetId: string, value: boolean): Promise<{ error?: string }> {
  const me = await getCurrentProfile()
  if (!me || !canManageSchoolTutors(me.role)) return { error: 'Only an admin can change this' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('set_school_tutor', { target_id: targetId, value: value === true })
  if (error) {
    if (error.code === '42501') return { error: 'You are not allowed to make this change' }
    if (error.code === '22023') return { error: 'A student cannot be an Englobal tutor' }
    return { error: error.message }
  }
  revalidatePath('/school', 'layout')
  revalidatePath('/school/groups')
  return {}
}
