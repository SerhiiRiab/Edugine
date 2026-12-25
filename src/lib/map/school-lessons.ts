import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

type Admin = ReturnType<typeof createAdminClient>

/**
 * The school's lessons (service role: map_codes are hidden from the browser
 * roles, 103): owned by admins, coordinators and Englobal tutors (113).
 * Left out: student tests (self_serve — the map's test, not lessons) and
 * copies (is_copy, 080 — owner, 2026-12-19: copies get no codes and don't
 * count). Null on a read error.
 */
export async function loadSchoolLessons<T>(admin: Admin, columns: string): Promise<T[] | null> {
  const staff = await admin.from('profiles').select('id').or('role.in.(admin,coordinator),school_tutor.eq.true')
  if (staff.error) return null
  const owners = (staff.data ?? []).map(p => p.id as string)
  const out: T[] = []
  const PAGE = 1000
  for (let from = 0; owners.length; from += PAGE) {
    const { data, error } = await admin
      .from('lessons')
      .select(columns)
      .in('owner_id', owners)
      .eq('self_serve', false)
      .eq('is_copy', false)
      .is('homework_for', null)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) return null
    out.push(...((data ?? []) as T[]))
    if (!data || data.length < PAGE) break
  }
  return out
}
