import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { onePerLesson, studentLessons, type ResultRow, type StudentLesson } from './history-core'
import { lessonHomeworkStatus, type LessonHomeworkStatus } from '@/lib/homework/server'
import { loadMissedLessons } from './attendance'

// Live lessons a signed-in student took part in (2c), from
// live_lesson_results (106). Read with the student's own client — RLS lets a
// student read only rows with student_id = them — and filtered to that too.

const COLUMNS = 'session_id, lesson_id, activity_index, activity_title, mechanic_id, participant_id, participant_name, student_id, score, correct, incorrect, total, session_started_at, recorded_at'

export interface StudentLessonView extends StudentLesson {
  title: string
  /** This lesson's homework for the student (144), if it has one. */
  homework?: LessonHomeworkStatus
  /** Invited, but didn't join (145). */
  missed?: boolean
  /** How many times the student was in this lesson (shown once). */
  times?: number
}

export async function loadStudentLessons(studentId: string, max = 100): Promise<StudentLessonView[]> {
  const supabase = await createClient()
  // Homework (137) has its own page: left out here (before 137 the filter fails → read all).
  const q = (live: boolean) => {
    const base = supabase.from('live_lesson_results').select(COLUMNS).eq('student_id', studentId)
    return (live ? base.is('homework_id', null) : base).order('recorded_at', { ascending: false }).limit(3000)
  }
  const first = await q(true)
  const { data, error } = first.error ? await q(false) : first
  if (error) return []
  const missed = (await loadMissedLessons(studentId)) ?? []
  const all: (StudentLesson & { missed?: boolean })[] = [
    ...studentLessons((data ?? []) as ResultRow[]),
    ...missed.map(m => ({ sessionId: m.sessionId, at: m.at, lessonId: m.lessonId, activities: [], correct: 0, total: 0, missed: true })),
  ].sort((a, b) => b.at.localeCompare(a.at))
  // One row per lesson (owner, 2026-12-25), however often it ran.
  const lessons = onePerLesson(all).slice(0, max)

  // A tutor's lesson is usually private, so the student can't read its row:
  // titles come with the service role, only for these lessons' ids.
  const ids = [...new Set(lessons.map(l => l.lessonId).filter((x): x is string => !!x))]
  const titles = new Map<string, string>()
  if (ids.length) {
    const { data: rows } = await createAdminClient().from('lessons').select('id, title').in('id', ids)
    for (const l of rows ?? []) titles.set(l.id as string, l.title as string)
  }
  const homework = await lessonHomeworkStatus(studentId, ids)
  return lessons.map(l => ({
    ...l,
    title: (l.lessonId && titles.get(l.lessonId)) || l.activities[0]?.title || 'Урок',
    ...(l.lessonId && homework.has(l.lessonId) ? { homework: homework.get(l.lessonId) } : {}),
  }))
}
