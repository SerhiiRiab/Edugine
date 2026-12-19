import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { computeCoverage, type Coverage, type CoverageLesson } from './coverage'
import { loadSchoolLessons } from './school-lessons'

/** Map coverage by the school's lessons (plan К5; see loadSchoolLessons). */
export async function loadMapCoverage(): Promise<Coverage | null> {
  const admin = createAdminClient()
  const [nodesRes, lessons] = await Promise.all([
    admin.from('map_nodes').select('code, cluster_code, level, can_do, position').order('position'),
    loadSchoolLessons<CoverageLesson>(admin, 'id, title, level, map_codes'),
  ])
  if (nodesRes.error || !lessons) return null
  return computeCoverage(nodesRes.data ?? [], lessons)
}
