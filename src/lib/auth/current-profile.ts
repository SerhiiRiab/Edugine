import 'server-only'
import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { createClient, getAuthedUser } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { toRole, homePathForRole, cleanGoals, type Role, type Goal } from './roles'

export interface CurrentProfile {
  user: User
  role: Role
  fullName: string | null
  email: string | null
  goals: Goal[]
  goalNote: string | null
}

/** Signed-in user + role, or null. One profiles read. */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const supabase = await createClient()
  const user = await getAuthedUser(supabase)
  if (!user) return null
  // Service role, keyed on the verified user id: profiles.email is not
  // readable by end-user roles (086_hide_profile_emails.sql).
  const { data } = await createAdminClient()
    .from('profiles')
    .select('role, full_name, email, goals, goal_note')
    .eq('id', user.id)
    .maybeSingle()
  return {
    user,
    role: toRole(data?.role),
    fullName: (data?.full_name as string | null) ?? null,
    email: (data?.email as string | null) ?? user.email ?? null,
    goals: cleanGoals(data?.goals),
    goalNote: (data?.goal_note as string | null) ?? null,
  }
}

/**
 * Gate a cabinet: not signed in → loginPath; wrong role → that role's own
 * cabinet. Server-side only — the role comes from the DB, never the client.
 */
export async function requireRole(
  allowed: (role: Role) => boolean,
  loginPath = '/login',
): Promise<CurrentProfile> {
  const profile = await getCurrentProfile()
  if (!profile) redirect(loginPath)
  if (!allowed(profile.role)) redirect(homePathForRole(profile.role))
  return profile
}
