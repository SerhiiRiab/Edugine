import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { recommendByCluster, type LessonCard, type RecLesson } from './recommend'
import { readPitch, studentBlurb } from '@/lib/lesson-pitch'
import { loadSchoolLessons } from './school-lessons'
import type { StudentMap } from './student-map'

type Row = RecLesson & { visibility: string | null; student_pitch?: unknown }

const COLUMNS = 'id, title, level, cover_image_url, slug, visibility, description, map_codes'

/**
 * Lessons per topic for the star map's panel, picked on the server from the
 * school's lessons' Map codes; the browser gets cards only (no codes). A
 * card links to the lesson page (answers hidden) only when the lesson is
 * public or unlisted and has a slug.
 */
export async function loadRecommendedLessons(map: StudentMap): Promise<Record<string, LessonCard[]>> {
  const admin = createAdminClient()
  // With the student pitch (123); without it before that migration.
  const rows = (await loadSchoolLessons<Row>(admin, `${COLUMNS}, student_pitch`)) ?? (await loadSchoolLessons<Row>(admin, COLUMNS))
  if (!rows) return {}
  const lessons: RecLesson[] = rows
    .filter(r => (r.map_codes ?? []).length)
    .map(({ student_pitch, ...r }) => ({
      ...r,
      // The sheet shows the student pitch, else the story part of the description.
      description: studentBlurb(readPitch(student_pitch), r.description) || null,
      slug: r.slug && (r.visibility === 'public' || r.visibility === 'unlisted') ? r.slug : null }))
  return recommendByCluster(
    map.clusters.map(c => ({ code: c.code, level: c.level, nodes: c.nodes.map(n => ({ code: n.code, level: n.level, state: n.state, canDo: n.canDo, sure: !(n.guess || c.provisional) })) })),
    lessons,
  )
}
