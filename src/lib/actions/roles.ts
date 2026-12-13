'use server'

import { revalidatePath } from 'next/cache'
import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { isRole } from '@/lib/auth/roles'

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
  revalidatePath('/school')
  revalidatePath('/admin')
  return {}
}
