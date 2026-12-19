import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { recommendByCluster, type LessonCard, type RecLesson } from './recommend'
import { loadSchoolLessons } from './school-lessons'
import type { StudentMap } from './student-map'

type Row = RecLesson & { visibility: string | null }

/**
 * Lessons per topic for the star map's panel, picked on the server from the
 * school's lessons' Map codes; the browser gets cards only (no codes). A
 * card links to the lesson page (answers hidden) only when the lesson is
 * public or unlisted and has a slug.
 */
export async function loadRecommendedLessons(map: StudentMap): Promise<Record<string, LessonCard[]>> {
  const rows = await loadSchoolLessons<Row>(createAdminClient(), 'id, title, level, cover_image_url, slug, visibility, description, map_codes')
  if (!rows) return {}
  const lessons: RecLesson[] = rows
    .filter(r => (r.map_codes ?? []).length)
    .map(r => ({ ...r, slug: r.slug && (r.visibility === 'public' || r.visibility === 'unlisted') ? r.slug : null }))
  return recommendByCluster(
    map.clusters.map(c => ({ code: c.code, level: c.level, nodes: c.nodes.map(n => ({ code: n.code, level: n.level, state: n.state, canDo: n.canDo })) })),
    lessons,
  )
}
