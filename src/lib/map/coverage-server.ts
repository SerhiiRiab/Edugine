import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { computeCoverage, type Coverage, type CoverageLesson } from './coverage'

/**
 * Map coverage by the school's lessons (plan К5). Service role: map_codes are
 * hidden from the browser roles (103). The school's lessons = those owned by
 * admins, coordinators and Englobal tutors (113). Left out: student tests
 * (self_serve — the map's test, not lessons) and copies (is_copy, 080 — owner,
 * 2026-12-19: copies get no codes and don't count).
 */
export async function loadMapCoverage(): Promise<Coverage | null> {
  const admin = createAdminClient()
  const [nodesRes, staffRes] = await Promise.all([
    admin.from('map_nodes').select('code, cluster_code, level, can_do, position').order('position'),
    admin.from('profiles').select('id').or('role.in.(admin,coordinator),school_tutor.eq.true'),
  ])
  if (nodesRes.error || staffRes.error) return null
  const owners = (staffRes.data ?? []).map(p => p.id as string)

  const lessons: CoverageLesson[] = []
  const PAGE = 1000
  for (let from = 0; owners.length; from += PAGE) {
    const { data, error } = await admin
      .from('lessons')
      .select('id, title, level, map_codes')
      .in('owner_id', owners)
      .eq('self_serve', false)
      .eq('is_copy', false)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) return null
    lessons.push(...((data ?? []) as CoverageLesson[]))
    if (!data || data.length < PAGE) break
  }
  return computeCoverage(nodesRes.data ?? [], lessons)
}
