import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { all } from '@/lib/map/report'
import { buildStudentRows, type StudentListRow } from './students-core'

/** Every student for /school/students. Caller checks the role.
 *  Tables from 089 / 091 / 093 that aren't there yet just add nothing. */
export async function loadSchoolStudents(): Promise<StudentListRow[]> {
  const admin = createAdminClient()
  const safe = async <T>(label: string, run: () => Promise<T[]>): Promise<T[]> => {
    try {
      return await run()
    } catch (e) {
      console.error(`[loadSchoolStudents] ${label}:`, e instanceof Error ? e.message : e)
      return []
    }
  }

  const [profiles, states, sessions, trials, staff] = await Promise.all([
    safe('profiles', async () => {
      type P = {
        id: string; full_name: string | null; email: string | null; created_at: string
        added_by?: string | null; added_at?: string | null; invite_sent_at?: string | null
        tutor_id?: string | null; student_status?: string | null
      }
      try {
        return await all<P>((f, t) =>
          admin.from('profiles').select('id, full_name, email, created_at, added_by, added_at, invite_sent_at, tutor_id, student_status').eq('role', 'student').range(f, t))
      } catch {
        // Before 133: no tutor_id / student_status.
      }
      try {
        return await all<P>((f, t) =>
          admin.from('profiles').select('id, full_name, email, created_at, added_by, added_at, invite_sent_at').eq('role', 'student').range(f, t))
      } catch {
        // Before 132 there are no added_by / added_at / invite_sent_at.
        return await all<P>((f, t) => admin.from('profiles').select('id, full_name, email, created_at').eq('role', 'student').range(f, t))
      }
    }),
    safe('states', () => all<{ student_id: string; cluster_code: string; state: string; provisional: boolean; updated_at: string }>((f, t) =>
      admin.from('student_cluster_states').select('student_id, cluster_code, state, provisional, updated_at').range(f, t))),
    safe('sessions', () => all<{ student_id: string; status: string; finished_at: string | null; created_at: string }>((f, t) =>
      admin.from('sessions').select('student_id, status, finished_at, created_at').not('student_id', 'is', null).range(f, t))),
    safe('trials', async () => {
      try {
        return await all<{ student_id: string; status: string; tutor_id: string | null; created_at: string }>((f, t) =>
          admin.from('trial_requests').select('student_id, status, tutor_id, created_at').range(f, t))
      } catch {
        // Before 093 there is no tutor_id.
        const rows = await all<{ student_id: string; status: string; created_at: string }>((f, t) =>
          admin.from('trial_requests').select('student_id, status, created_at').range(f, t))
        return rows.map(r => ({ ...r, tutor_id: null }))
      }
    }),
    safe('staff', () => all<{ id: string; full_name: string | null; email: string | null }>((f, t) =>
      admin.from('profiles').select('id, full_name, email').in('role', ['tutor', 'coordinator', 'admin']).range(f, t))),
  ])

  // Sign-in dates only matter for students the school added (invited, not
  // signed in yet). One listUsers walk per page, never a call per row.
  const lastSignIn = profiles.some(p => p.added_at || p.added_by) ? await loadLastSignIns(admin) : undefined

  return buildStudentRows({
    profiles,
    lastSignIn,
    states,
    sessions,
    trials,
    staffNames: new Map(staff.map(s => [s.id, s.full_name || s.email || s.id])),
  })
}

/** auth user id → last_sign_in_at, every page of the auth admin API. */
export async function loadLastSignIns(admin: ReturnType<typeof createAdminClient>): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>()
  const perPage = 1000
  try {
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
      if (error) throw error
      for (const u of data.users) out.set(u.id, u.last_sign_in_at ?? null)
      if (data.users.length < perPage) break
    }
  } catch (e) {
    console.error('[loadLastSignIns]', e instanceof Error ? e.message : e)
  }
  return out
}
