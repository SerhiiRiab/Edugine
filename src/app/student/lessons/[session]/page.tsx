import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth/current-profile'
import { createAdminClient } from '@/lib/supabase/admin'
import { lessonOfStudentSession, loadMissedLessons } from '@/lib/live-results/attendance'
import { lessonHomeworkStatus } from '@/lib/homework/server'
import { readVocabulary } from '@/lib/lesson-vocabulary'
import { isUsableLessonBoardSnapshot, lessonBoardSnapshotHasContent, type LessonBoardSnapshot } from '@/lib/mechanics/lesson-board/types'
import { LessonWordsList } from '@/components/student/lesson-words-list'
import { BoardPicture } from '@/components/student/board-picture'

export const metadata: Metadata = { title: 'Матеріали уроку — EnGlobal' }
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// «Матеріали уроку» (145): a live lesson the student was in or missed — its
// words (save to My Vocabulary) and the Lesson Board as the teacher prepared
// it (what the class drew is never saved), plus its homework.
export default async function LessonMaterialsPage({ params }: { params: Promise<{ session: string }> }) {
  const profile = await requireRole(r => r === 'student', '/start/login')
  const { session } = await params
  if (!UUID_RE.test(session)) notFound()
  const lessonId = await lessonOfStudentSession(profile.user.id, session)
  if (!lessonId) notFound()

  const admin = createAdminClient()
  const [{ data: lesson }, { data: vocabRow }, { data: boards }, missed, homework] = await Promise.all([
    admin.from('lessons').select('title').eq('id', lessonId).maybeSingle(),
    admin.from('lessons').select('vocabulary').eq('id', lessonId).maybeSingle(),
    admin.from('lesson_activities').select('position, content_sets(title, content_items(data, position))').eq('lesson_id', lessonId).eq('mechanic_id', 'lesson_board').order('position'),
    loadMissedLessons(profile.user.id),
    lessonHomeworkStatus(profile.user.id, [lessonId]),
  ])
  if (!lesson) notFound()
  const words = readVocabulary(vocabRow?.vocabulary)
  type B = { position: number; content_sets: { title: string | null; content_items: { data: Record<string, unknown>; position: number }[] } | null }
  const prepared = ((boards ?? []) as unknown as B[]).map(b => {
    const first = [...(b.content_sets?.content_items ?? [])].sort((x, y) => x.position - y.position)[0]
    const snap = first?.data?.snapshot
    return isUsableLessonBoardSnapshot(snap) && lessonBoardSnapshotHasContent(snap as LessonBoardSnapshot)
      ? { title: b.content_sets?.title || 'Дошка уроку', snapshot: snap as LessonBoardSnapshot }
      : null
  }).filter((x): x is { title: string; snapshot: LessonBoardSnapshot } => !!x)
  const wasMissed = !!missed?.some(m => m.sessionId === session)
  const hw = homework.get(lessonId)

  return (
    <div className="space-y-5">
      <Link href="/student/lessons" className="text-sm text-violet-600 hover:underline">← Мої уроки</Link>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-500">Матеріали уроку</p>
        <h1 className="text-2xl font-bold text-slate-800">{lesson.title as string}</h1>
        {wasMissed && <p className="text-sm text-slate-600 mt-1">Ви пропустили цей урок. Перегляньте слова й дошку, а потім зробіть домашнє.</p>}
      </div>

      {hw && (
        <Link href={`/student/homework/${hw.id}`} className="block bg-white rounded-3xl border border-amber-200 p-5 hover:border-amber-300">
          <p className="font-semibold text-slate-800">Домашнє до уроку</p>
          <p className="text-sm text-slate-600 mt-0.5">
            {hw.state === 'done' ? `Виконано${hw.score !== null ? ` · ${hw.score}%` : ''}` : hw.state === 'started' ? 'Продовжити →' : 'Зробити →'}
          </p>
        </Link>
      )}

      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-semibold text-slate-800">Lesson words</h2>
        {words.length
          ? <LessonWordsList words={words} lessonId={lessonId} />
          : <p className="text-sm text-slate-500">До цього уроку немає списку слів.</p>}
      </section>

      {prepared.map((b, i) => (
        <section key={i} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h2 className="font-semibold text-slate-800">{prepared.length > 1 ? b.title : 'Дошка уроку'}</h2>
          <p className="text-xs text-slate-500">Дошка, яку викладач підготував до уроку.</p>
          <BoardPicture snapshot={b.snapshot} />
        </section>
      ))}
    </div>
  )
}
